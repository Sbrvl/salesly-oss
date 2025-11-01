"""Persistence with explicit SQL, run as the least-privileged salesly_coach role.

Row-level security only shows the coach the rows of the user named by app.user_id, so every
query on user data runs in a transaction that sets it first (see the PR 2 security migration).
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool

from coach.domain import Evaluation, NewAttempt, Profile, Scenario

_SET_USER = "select set_config('app.user_id', %s, true)"
_SCENARIO = """
select id, slug, kind, title, topic, skill, difficulty, situation, prompt, rubric,
       reference_answer, rubric_version
from scenarios where id = %s
"""
_PROFILE = "select focus, role_title, context from profiles where id = %s"
# Matches the composite foreign key: a retry chain stays within one user and one scenario.
_PARENT_FOLLOW_UPS = """
select coalesce(e.follow_ups, '[]'::jsonb)
from attempts a left join evaluations e on e.attempt_id = a.id
where a.id = %s and a.user_id = %s and a.scenario_id = %s
"""
# Serialises attempt creation per user so concurrent requests cannot overrun the daily limit.
_LOCK_USER = "select pg_advisory_xact_lock(hashtextextended(%s::text, 0))"
_RECENT_ATTEMPTS = (
    "select count(*) from attempts where user_id = %s and created_at > now() - interval '24 hours'"
)
# Runs as the function's owner: the count covers every user, which RLS would hide from the coach.
_ALL_RECENT_ATTEMPTS = "select public.count_attempts_last_24h()"
# The oldest attempt in the window leaves it first, freeing one slot.
_LIMIT_RESETS_AT = """
select min(created_at) + interval '24 hours' from attempts
where user_id = %s and created_at > now() - interval '24 hours'
"""
_INSERT_ATTEMPT = """
insert into attempts (user_id, scenario_id, parent_attempt_id, mode, prompt, answer, status)
values (%s, %s, %s, %s, %s, %s, 'pending')
returning id
"""
_INSERT_EVALUATION = """
insert into evaluations (attempt_id, score, criteria, red_flags, follow_ups, summary, model,
    prompt_version, rubric_version, input_tokens, output_tokens, cost_usd, latency_ms, trace_id)
values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
"""
_MARK_EVALUATED = "update attempts set status = 'evaluated' where id = %s"
_MARK_FAILED = "update attempts set status = 'failed' where id = %s and status = 'pending'"


class AttemptRepository(Protocol):
    async def load_scenario(self, scenario_id: UUID) -> Scenario | None: ...

    async def load_profile(self, user_id: UUID) -> Profile | None: ...

    async def parent_follow_ups(
        self, user_id: UUID, scenario_id: UUID, attempt_id: UUID
    ) -> list[str] | None:
        """The parent's follow-up questions, or None unless it is this user's, for this scenario."""
        ...

    async def count_recent_attempts(self) -> int:
        """Attempts by all users in the last 24 hours."""
        ...

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        """Insert a pending attempt, or return None when the user is at the daily limit."""
        ...

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        """When the user's oldest attempt of the last 24 hours leaves the window."""
        ...

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        """Store the evaluation and mark its attempt evaluated, atomically."""
        ...

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None: ...


class PostgresRepository:
    def __init__(self, pool: AsyncConnectionPool[AsyncConnection[Any]]) -> None:
        self._pool = pool

    @asynccontextmanager
    async def _as_user(self, user_id: UUID) -> AsyncIterator[AsyncConnection[Any]]:
        """A transaction in which row-level security shows only this user's rows."""
        async with self._pool.connection() as conn, conn.transaction():
            await conn.execute(_SET_USER, (str(user_id),))
            yield conn

    async def load_scenario(self, scenario_id: UUID) -> Scenario | None:
        async with self._pool.connection() as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_SCENARIO, (scenario_id,))
            row = await cur.fetchone()
        return None if row is None else Scenario.model_validate(row)

    async def load_profile(self, user_id: UUID) -> Profile | None:
        async with self._as_user(user_id) as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_PROFILE, (user_id,))
            row = await cur.fetchone()
        return None if row is None else Profile.model_validate(row)

    async def parent_follow_ups(
        self, user_id: UUID, scenario_id: UUID, attempt_id: UUID
    ) -> list[str] | None:
        async with self._as_user(user_id) as conn:
            cursor = await conn.execute(_PARENT_FOLLOW_UPS, (attempt_id, user_id, scenario_id))
            row = await cursor.fetchone()
        return None if row is None else [str(question) for question in row[0]]

    async def count_recent_attempts(self) -> int:
        async with self._pool.connection() as conn:
            row = await (await conn.execute(_ALL_RECENT_ATTEMPTS)).fetchone()
        if row is None:
            raise RuntimeError("count_attempts_last_24h returned no row")
        return int(row[0])

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        async with self._as_user(attempt.user_id) as conn:
            await conn.execute(_LOCK_USER, (attempt.user_id,))
            counted = await (await conn.execute(_RECENT_ATTEMPTS, (attempt.user_id,))).fetchone()
            if counted is None or counted[0] >= daily_limit:
                return None
            cursor = await conn.execute(
                _INSERT_ATTEMPT,
                (
                    attempt.user_id,
                    attempt.scenario_id,
                    attempt.parent_attempt_id,
                    attempt.mode,
                    attempt.prompt,
                    attempt.answer,
                ),
            )
            inserted = await cursor.fetchone()
        if inserted is None:
            raise RuntimeError("insert into attempts returned no id")
        return UUID(str(inserted[0]))

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        async with self._as_user(user_id) as conn:
            row = await (await conn.execute(_LIMIT_RESETS_AT, (user_id,))).fetchone()
        # No attempt left in the window by now means a slot is already free.
        return row[0] if row and row[0] else datetime.now(UTC)

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        data = evaluation.model_dump(mode="json")
        async with self._as_user(user_id) as conn:
            await conn.execute(
                _INSERT_EVALUATION,
                (
                    evaluation.attempt_id,
                    evaluation.score,
                    Jsonb(data["criteria"]),
                    Jsonb(data["red_flags"]),
                    Jsonb(data["follow_ups"]),
                    evaluation.summary,
                    evaluation.model,
                    evaluation.prompt_version,
                    evaluation.rubric_version,
                    evaluation.input_tokens,
                    evaluation.output_tokens,
                    evaluation.cost_usd,
                    evaluation.latency_ms,
                    evaluation.trace_id,
                ),
            )
            await conn.execute(_MARK_EVALUATED, (evaluation.attempt_id,))

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None:
        async with self._as_user(user_id) as conn:
            await conn.execute(_MARK_FAILED, (attempt_id,))
