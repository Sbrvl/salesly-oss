"""Persistence with explicit SQL, run as the least-privileged salesly_coach role."""

from typing import Protocol
from uuid import UUID

from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool

from coach.domain import Evaluation, NewAttempt, Profile, Scenario

_SCENARIO = """
select id, slug, kind, title, topic, skill, difficulty, situation, prompt, rubric,
       reference_answer, rubric_version
from scenarios where id = %s
"""
_PROFILE = "select focus, role_title, context from profiles where id = %s"
_PARENT_OWNED = "select exists(select 1 from attempts where id = %s and user_id = %s)"
# Serialises attempt creation per user so concurrent requests cannot overrun the daily limit.
_LOCK_USER = "select pg_advisory_xact_lock(hashtextextended(%s::text, 0))"
_RECENT_ATTEMPTS = (
    "select count(*) from attempts where user_id = %s and created_at > now() - interval '24 hours'"
)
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

    async def owns_attempt(self, user_id: UUID, attempt_id: UUID) -> bool: ...

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        """Insert a pending attempt, or return None when the user is at the daily limit."""
        ...

    async def save_evaluation(self, evaluation: Evaluation) -> None:
        """Store the evaluation and mark its attempt evaluated, atomically."""
        ...

    async def mark_failed(self, attempt_id: UUID) -> None: ...


class PostgresRepository:
    def __init__(self, pool: AsyncConnectionPool) -> None:
        self._pool = pool

    async def load_scenario(self, scenario_id: UUID) -> Scenario | None:
        async with self._pool.connection() as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_SCENARIO, (scenario_id,))
            row = await cur.fetchone()
        return None if row is None else Scenario.model_validate(row)

    async def load_profile(self, user_id: UUID) -> Profile | None:
        async with self._pool.connection() as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_PROFILE, (user_id,))
            row = await cur.fetchone()
        return None if row is None else Profile.model_validate(row)

    async def owns_attempt(self, user_id: UUID, attempt_id: UUID) -> bool:
        async with self._pool.connection() as conn:
            cursor = await conn.execute(_PARENT_OWNED, (attempt_id, user_id))
            row = await cursor.fetchone()
        return bool(row and row[0])

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        async with self._pool.connection() as conn, conn.transaction():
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

    async def save_evaluation(self, evaluation: Evaluation) -> None:
        data = evaluation.model_dump(mode="json")
        async with self._pool.connection() as conn, conn.transaction():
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

    async def mark_failed(self, attempt_id: UUID) -> None:
        async with self._pool.connection() as conn:
            await conn.execute(_MARK_FAILED, (attempt_id,))
