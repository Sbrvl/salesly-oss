"""Persistence with explicit SQL, run as the least-privileged salesly_coach role.

Row-level security only shows the coach the rows of the user named by app.user_id, so every
query on user data runs in a transaction that sets it first (see the PR 2 security migration).
"""

from collections.abc import AsyncIterator, Sequence
from contextlib import asynccontextmanager
from typing import Any, Protocol
from uuid import UUID

from psycopg import AsyncConnection
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from psycopg_pool import AsyncConnectionPool

from coach.domain import Evaluation, NewAttempt, Profile, Scenario
from coach.embeddings import Vector, vector_literal
from coach.memory import PastAttempt, ReferenceAnswer, weakest_labels

POOL_OPEN_TIMEOUT_SECONDS = 10

_SET_USER = "select set_config('app.user_id', %s, true)"
_SCENARIO_COLUMNS = """
select id, slug, kind, title, topic, skill, difficulty, situation, prompt, rubric,
       reference_answer, rubric_version
from scenarios"""
_SCENARIO = f"{_SCENARIO_COLUMNS} where id = %s"
# Vector types and operators live in the extensions schema, which the coach role's search_path
# omits, hence the schema-qualified casts and operator(extensions.<=>).
_STORE_ATTEMPT_EMBEDDING = "update attempts set embedding = %s::extensions.vector where id = %s"
_CLOSEST_REFERENCE = """
select title, reference_answer,
       1 - (embedding operator(extensions.<=>) %(vector)s::extensions.vector)
from scenarios
where kind = %(kind)s and id <> %(scenario_id)s and embedding is not null
order by embedding operator(extensions.<=>) %(vector)s::extensions.vector
limit 1
"""
_RECENT_EVALUATED = """
select a.id as attempt_id, a.scenario_id, s.title as scenario_title, e.score, a.created_at,
       1 - (s.embedding operator(extensions.<=>) current_scenario.embedding) as similarity,
       e.criteria
from attempts a
join evaluations e on e.attempt_id = a.id
join scenarios s on s.id = a.scenario_id
cross join (select embedding from scenarios where id = %(scenario_id)s) as current_scenario
where a.user_id = %(user_id)s and a.id <> %(attempt_id)s
order by a.created_at desc
limit %(limit)s
"""
_SCENARIOS_TO_EMBED = f"{_SCENARIO_COLUMNS} where %(refresh)s or embedding is null order by id"
_STORE_SCENARIO_EMBEDDING = "update scenarios set embedding = %s::extensions.vector where id = %s"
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

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        """Store the evaluation and mark its attempt evaluated, atomically."""
        ...

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None: ...

    async def store_attempt_embedding(
        self, user_id: UUID, attempt_id: UUID, vector: Vector
    ) -> None: ...

    async def closest_reference(
        self, vector: Vector, kind: str, exclude_scenario_id: UUID
    ) -> ReferenceAnswer | None:
        """The reference answer of the most similar other scenario of the same kind."""
        ...

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        """The user's latest evaluated attempts, with their scenario's similarity to this one."""
        ...


def _past_attempt(row: dict[str, Any]) -> PastAttempt:
    return PastAttempt.model_validate({**row, "weakest": weakest_labels(row["criteria"])})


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

    async def store_attempt_embedding(
        self, user_id: UUID, attempt_id: UUID, vector: Vector
    ) -> None:
        async with self._as_user(user_id) as conn:
            await conn.execute(_STORE_ATTEMPT_EMBEDDING, (vector_literal(vector), attempt_id))

    async def closest_reference(
        self, vector: Vector, kind: str, exclude_scenario_id: UUID
    ) -> ReferenceAnswer | None:
        params = {
            "vector": vector_literal(vector),
            "kind": kind,
            "scenario_id": exclude_scenario_id,
        }
        async with self._pool.connection() as conn:
            row = await (await conn.execute(_CLOSEST_REFERENCE, params)).fetchone()
        if row is None:
            return None
        return ReferenceAnswer(scenario_title=row[0], answer=row[1], similarity=row[2])

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        params = {
            "user_id": user_id,
            "scenario_id": scenario_id,
            "attempt_id": exclude_attempt_id,
            "limit": limit,
        }
        async with self._as_user(user_id) as conn, conn.cursor(row_factory=dict_row) as cur:
            await cur.execute(_RECENT_EVALUATED, params)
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
