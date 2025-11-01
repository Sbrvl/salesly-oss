"""Persistence with explicit SQL, run as the least-privileged salesly_coach role.

Row-level security only shows the coach the rows of the user named by app.user_id, so every
query on user data runs in a transaction that sets it first (see the PR 2 security migration).
"""

from collections.abc import AsyncIterator, Sequence
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from typing import Any, Protocol
from uuid import UUID

from psycopg import AsyncConnection, errors
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool

from coach.domain import (
    Evaluation,
    NewAttempt,
    PracticeRound,
    Profile,
    RoundMomentTakenError,
    Scenario,
)
from coach.embeddings import Vector, vector_literal
from coach.memory import MIN_SCENARIO_SIMILARITY, PastAttempt, criterion_levels

POOL_OPEN_TIMEOUT_SECONDS = 10
# Settings.effective_pending_timeout_seconds at the default LLM_TIMEOUT_SECONDS (720 s worst
# case + 60 s); also the default for tools that never create attempts.
DEFAULT_PENDING_TIMEOUT_SECONDS = 780.0

_SET_USER = "select set_config('app.user_id', %s, true)"
_SCENARIO_COLUMNS = """
select id, slug, title, call_stage, product_area, buyer_persona, archived_at, topic, skill,
       difficulty, situation, prompt, rubric, reference_answer, rubric_version
from scenarios"""
_SCENARIO = f"{_SCENARIO_COLUMNS} where id = %s"
# The user's evaluated attempts on this scenario or on a similar one, filtered before the limit
# so older relevant attempts are not crowded out by newer unrelated ones. Vector operators live
# in the extensions schema, which the coach role's search_path omits.
_PROGRESS_MEMORY = """
select a.id as attempt_id, a.scenario_id, s.title as scenario_title, a.created_at, e.criteria
from attempts a
join evaluations e on e.attempt_id = a.id
join scenarios s on s.id = a.scenario_id
join scenarios current_scenario on current_scenario.id = %(scenario_id)s
where a.user_id = %(user_id)s and a.id <> %(attempt_id)s
  and (a.scenario_id = current_scenario.id
       or 1 - (s.embedding operator(extensions.<=>) current_scenario.embedding)
          >= %(min_similarity)s)
order by a.created_at desc
limit %(limit)s
"""
_SCENARIOS_TO_EMBED = f"{_SCENARIO_COLUMNS} where %(refresh)s or embedding is null order by id"
_STORE_SCENARIO_EMBEDDING = "update scenarios set embedding = %s::extensions.vector where id = %s"
_PROFILE = """
select product_area, role_title, product_name, product_summary, context from profiles where id = %s
"""
# The one implementation of {product} and {product_summary}, shared with the web app.
_RENDER = "select public.render_scenario_text(%s, %s, %s)"
# A pending attempt older than the pending timeout is treated as failed: its evaluation died
# without marking it (a crash, a redeploy, a client gone before the stream started).
_ROUND = """
select r.id, r.scenario_ids, r.completed_at, r.abandoned_at,
       coalesce(array_agg(a.scenario_id) filter (where a.id is not null), '{}')
         as answered_scenario_ids
from practice_rounds r
left join attempts a on a.round_id = r.id
  and (a.status = 'evaluated'
       or (a.status = 'pending' and a.created_at > now() - make_interval(secs => %s)))
where r.id = %s and r.user_id = %s
group by r.id
"""
_EXPIRE_STALE_PENDING = """
update attempts set status = 'failed'
where round_id = %s and scenario_id = %s and status = 'pending'
  and created_at <= now() - make_interval(secs => %s)
"""
# Taken first in the evaluation's transaction, so two evaluations finishing the same round run one
# after the other and the second one's _COMPLETE_ROUND sees the first one's committed attempt.
# The coach's UPDATE (completed_at) grant is what the lock needs; NO KEY keeps it from blocking the
# FOR KEY SHARE lock that inserting an attempt into the round takes for its foreign key.
_LOCK_ROUND = """
select 1 from practice_rounds
where id = (select round_id from attempts where id = %s)
for no key update
"""
# Runs in the evaluation's transaction; public.settle_round holds the rule (retired moments,
# archived after the round started, are skipped).
_COMPLETE_ROUND = """
select public.settle_round(round_id) from attempts where id = %s and round_id is not null
"""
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
_RECENT_TRANSCRIPTIONS = """
select count(*), min(created_at) + interval '24 hours' from usage_events
where user_id = %s and kind = 'transcription' and created_at > now() - interval '24 hours'
"""
_INSERT_TRANSCRIPTION = "insert into usage_events (user_id, kind) values (%s, 'transcription')"
# Runs as the function's owner: the count covers every user, which RLS would hide from the coach.
_ALL_RECENT_ATTEMPTS = "select public.count_attempts_last_24h()"
# The oldest attempt in the window leaves it first, freeing one slot.
_LIMIT_RESETS_AT = """
select min(created_at) + interval '24 hours' from attempts
where user_id = %s and created_at > now() - interval '24 hours'
"""
_INSERT_ATTEMPT = """
insert into attempts
    (user_id, scenario_id, parent_attempt_id, mode, prompt, answer, speech, round_id, status)
values (%s, %s, %s, %s, %s, %s, %s, %s, 'pending')
returning id
"""
_INSERT_EVALUATION = """
insert into evaluations (attempt_id, score, criteria, red_flags, follow_ups, summary, model,
    prompt_version, rubric_version, input_tokens, output_tokens, cost_usd, latency_ms, trace_id)
values (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
"""
_MARK_EVALUATED = "update attempts set status = 'evaluated' where id = %s"
_MARK_FAILED = "update attempts set status = 'failed' where id = %s and status = 'pending'"
_ATTEMPT_STATUS = "select status from attempts where id = %s"


@asynccontextmanager
async def open_pool(database_url: str, max_size: int) -> AsyncIterator[AsyncConnectionPool]:
    """Fails fast when the database is unreachable."""
    pool = AsyncConnectionPool(
        database_url,
        open=False,
        min_size=1,
        max_size=max_size,
        # prepare_threshold None keeps the pool usable behind a transaction-mode pooler.
        kwargs={"autocommit": True, "prepare_threshold": None},
    )
    await pool.open(wait=True, timeout=POOL_OPEN_TIMEOUT_SECONDS)
    try:
        yield pool
    finally:
        await pool.close()


class AttemptRepository(Protocol):
    async def load_scenario(self, scenario_id: UUID) -> Scenario | None: ...

    async def load_profile(self, user_id: UUID) -> Profile | None: ...

    async def render_scenario_text(
        self, template: str, product_name: str | None, product_summary: str | None
    ) -> str:
        """public.render_scenario_text: fills {product} and {product_summary}."""
        ...

    async def load_round(self, user_id: UUID, round_id: UUID) -> PracticeRound | None:
        """The user's round with the scenarios already answered in it, or None if not theirs."""
        ...

    async def parent_follow_ups(
        self, user_id: UUID, scenario_id: UUID, attempt_id: UUID
    ) -> list[str] | None:
        """The parent's follow-up questions, or None unless it is this user's, for this scenario."""
        ...

    async def count_recent_attempts(self) -> int:
        """Attempts by all users in the last 24 hours."""
        ...

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        """Insert a pending attempt, or return None when the user is at the daily limit.

        Raises RoundMomentTakenError when a live attempt already answers the scenario in its round.
        """
        ...

    async def reserve_transcription(self, user_id: UUID, daily_limit: int) -> datetime | None:
        """Record a transcription; at the daily limit, return when the oldest one leaves it."""
        ...

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        """When the user's oldest attempt of the last 24 hours leaves the window."""
        ...

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        """Store the evaluation, mark its attempt evaluated and complete its round, atomically."""
        ...

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None: ...

    async def attempt_status(self, user_id: UUID, attempt_id: UUID) -> str | None:
        """pending, evaluated or failed; None when the attempt is not this user's."""
        ...

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        """The user's latest evaluated attempts on this scenario or a similar one, newest first."""
        ...


def _past_attempt(row: dict[str, Any]) -> PastAttempt:
    return PastAttempt.model_validate({**row, "levels": criterion_levels(row["criteria"])})


class PostgresRepository:
    def __init__(
        self,
        pool: AsyncConnectionPool[AsyncConnection[Any]],
        pending_timeout_seconds: float = DEFAULT_PENDING_TIMEOUT_SECONDS,
    ) -> None:
        self._pool = pool
        self._pending_timeout_seconds = pending_timeout_seconds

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

    async def render_scenario_text(
        self, template: str, product_name: str | None, product_summary: str | None
    ) -> str:
        async with self._pool.connection() as conn:
            row = await (
                await conn.execute(_RENDER, (template, product_name, product_summary))
            ).fetchone()
        if row is None:
            raise RuntimeError("render_scenario_text returned no row")
        return str(row[0])

    async def load_round(self, user_id: UUID, round_id: UUID) -> PracticeRound | None:
        async with self._as_user(user_id) as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_ROUND, (self._pending_timeout_seconds, round_id, user_id))
            row = await cur.fetchone()
        return None if row is None else PracticeRound.model_validate(row)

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
        try:
            return await self._insert_attempt(attempt, daily_limit)
        except errors.UniqueViolation as error:
            if error.diag.constraint_name == "attempts_one_live_per_round_scenario":
                raise RoundMomentTakenError from error
            raise

    async def _insert_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        async with self._as_user(attempt.user_id) as conn:
            await conn.execute(_LOCK_USER, (attempt.user_id,))
            counted = await (await conn.execute(_RECENT_ATTEMPTS, (attempt.user_id,))).fetchone()
            if counted is None or counted[0] >= daily_limit:
                return None
            if attempt.round_id is not None:
                await conn.execute(
                    _EXPIRE_STALE_PENDING,
                    (attempt.round_id, attempt.scenario_id, self._pending_timeout_seconds),
                )
            cursor = await conn.execute(
                _INSERT_ATTEMPT,
                (
                    attempt.user_id,
                    attempt.scenario_id,
                    attempt.parent_attempt_id,
                    attempt.mode,
                    attempt.prompt,
                    attempt.answer,
                    Jsonb(attempt.speech.model_dump(mode="json")) if attempt.speech else None,
                    attempt.round_id,
                ),
            )
            inserted = await cursor.fetchone()
        if inserted is None:
            raise RuntimeError("insert into attempts returned no id")
        return UUID(str(inserted[0]))

    async def reserve_transcription(self, user_id: UUID, daily_limit: int) -> datetime | None:
        async with self._as_user(user_id) as conn:
            await conn.execute(_LOCK_USER, (user_id,))
            row = await (await conn.execute(_RECENT_TRANSCRIPTIONS, (user_id,))).fetchone()
            if row is None:
                return datetime.now(UTC)
            count, resets_at = row
            if count >= daily_limit:
                return resets_at or datetime.now(UTC)
            await conn.execute(_INSERT_TRANSCRIPTION, (user_id,))
        return None

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        async with self._as_user(user_id) as conn:
            row = await (await conn.execute(_LIMIT_RESETS_AT, (user_id,))).fetchone()
        # No attempt left in the window by now means a slot is already free.
        return row[0] if row and row[0] else datetime.now(UTC)

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        data = evaluation.model_dump(mode="json")
        async with self._as_user(user_id) as conn:
            await conn.execute(_LOCK_ROUND, (evaluation.attempt_id,))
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
            await conn.execute(_COMPLETE_ROUND, (evaluation.attempt_id,))

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None:
        async with self._as_user(user_id) as conn:
            await conn.execute(_MARK_FAILED, (attempt_id,))

    async def attempt_status(self, user_id: UUID, attempt_id: UUID) -> str | None:
        async with self._as_user(user_id) as conn:
            row = await (await conn.execute(_ATTEMPT_STATUS, (attempt_id,))).fetchone()
        return None if row is None else str(row[0])

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        params = {
            "user_id": user_id,
            "scenario_id": scenario_id,
            "attempt_id": exclude_attempt_id,
            "min_similarity": MIN_SCENARIO_SIMILARITY,
            "limit": limit,
        }
        async with self._as_user(user_id) as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_PROGRESS_MEMORY, params)
            rows = await cur.fetchall()
        return [_past_attempt(row) for row in rows]

    async def scenarios_to_embed(self, refresh: bool) -> list[Scenario]:
        async with self._pool.connection() as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_SCENARIOS_TO_EMBED, {"refresh": refresh})
            rows = await cur.fetchall()
        return [Scenario.model_validate(row) for row in rows]

    async def store_scenario_embeddings(self, embeddings: Sequence[tuple[UUID, Vector]]) -> None:
        async with self._pool.connection() as conn, conn.transaction(), conn.cursor() as cur:
            await cur.executemany(
                _STORE_SCENARIO_EMBEDDING,
                [(vector_literal(vector), scenario_id) for scenario_id, vector in embeddings],
            )
