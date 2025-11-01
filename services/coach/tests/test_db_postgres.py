"""PostgresRepository against a real database, run with `uv run pytest -m db`.

DATABASE_URL connects as salesly_coach (row-level security applies, as in production) and
ADMIN_DATABASE_URL as postgres, only to create and remove test users and scenario embeddings.
Skipped unless both are set; CI runs it against the local Supabase database.
"""

import os
from collections.abc import AsyncIterator
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import psycopg
import pytest

from coach.db import PostgresRepository, open_pool
from coach.domain import CriterionResult, Evaluation, Level
from coach.embeddings import EMBEDDING_DIMENSIONS, vector_literal
from coach.memory import MEMORY_SIZE
from tests.fakes import text_attempt

COACH_URL = os.environ.get("DATABASE_URL", "")
ADMIN_URL = os.environ.get("ADMIN_DATABASE_URL", "")

pytestmark = [
    pytest.mark.db,
    pytest.mark.skipif(
        not (COACH_URL and ADMIN_URL), reason="needs DATABASE_URL and ADMIN_DATABASE_URL"
    ),
]

_SET_EMBEDDING = "update public.scenarios set embedding = %s::extensions.vector where id = %s"


def axis(index: int) -> str:
    return vector_literal([1.0 if i == index else 0.0 for i in range(EMBEDDING_DIMENSIONS)])


@pytest.fixture
async def admin() -> AsyncIterator[psycopg.AsyncConnection[Any]]:
    async with await psycopg.AsyncConnection.connect(ADMIN_URL, autocommit=True) as conn:
        yield conn


@pytest.fixture
async def repository() -> AsyncIterator[PostgresRepository]:
    async with open_pool(COACH_URL, max_size=2) as pool:
        yield PostgresRepository(pool)


@pytest.fixture
async def users(admin: psycopg.AsyncConnection[Any]) -> AsyncIterator[tuple[UUID, UUID]]:
    alice, bob = uuid4(), uuid4()
    for user_id in (alice, bob):
        await admin.execute(
            "insert into auth.users (id, aud, role, email) "
            "values (%s, 'authenticated', 'authenticated', %s)",
            (user_id, f"{user_id}@example.test"),
        )
    yield alice, bob
    await admin.execute("delete from auth.users where id = any(%s)", ([alice, bob],))


@pytest.fixture
async def scenarios(admin: psycopg.AsyncConnection[Any]) -> AsyncIterator[list[UUID]]:
    """Three seed scenarios: the second embedded like the first, the third unlike both."""
    cursor = await admin.execute(
        "select id, embedding::text from public.scenarios order by slug limit 3"
    )
    rows = await cursor.fetchall()
    for (scenario_id, _), vector in zip(rows, (axis(0), axis(0), axis(1)), strict=True):
        await admin.execute(_SET_EMBEDDING, (vector, scenario_id))
    yield [scenario_id for scenario_id, _ in rows]
    for scenario_id, original in rows:
        await admin.execute(_SET_EMBEDDING, (original, scenario_id))


async def evaluated(repository: PostgresRepository, user_id: UUID, scenario_id: UUID) -> UUID:
    attempt_id = await repository.create_attempt(
        text_attempt(user_id, scenario_id), daily_limit=100
    )
    assert attempt_id is not None
    criterion = CriterionResult(
        id="discover",
        label="Discover",
        weight=1,
        level=Level.SOLID,
        evidence=[],
        rationale="",
        supported=True,
    )
    await repository.save_evaluation(
        user_id,
        Evaluation(
            attempt_id=attempt_id,
            score=67,
            criteria=[criterion],
            red_flags=[],
            follow_ups=[],
            summary="",
            model="m",
            prompt_version="v",
            rubric_version=1,
            input_tokens=0,
            output_tokens=0,
            cost_usd=Decimal(0),
            latency_ms=0,
            trace_id=None,
        ),
    )
    return attempt_id


async def memory_ids(
    repository: PostgresRepository, user_id: UUID, scenario_id: UUID
) -> list[UUID]:
    memory = await repository.recent_evaluated_attempts(user_id, scenario_id, uuid4(), MEMORY_SIZE)
    return [past.attempt_id for past in memory]


async def test_memory_holds_only_the_users_own_attempts(
    repository: PostgresRepository, users: tuple[UUID, UUID], scenarios: list[UUID]
) -> None:
    alice, bob = users
    alices = await evaluated(repository, alice, scenarios[0])
    bobs = await evaluated(repository, bob, scenarios[0])

    assert await memory_ids(repository, alice, scenarios[0]) == [alices]
    assert await memory_ids(repository, bob, scenarios[0]) == [bobs]


async def test_memory_filters_by_scenario_before_limiting(
    repository: PostgresRepository, users: tuple[UUID, UUID], scenarios: list[UUID]
) -> None:
    alice, _ = users
    same, similar, unrelated = scenarios
    oldest_same = await evaluated(repository, alice, same)
    for _ in range(MEMORY_SIZE + 1):
        await evaluated(repository, alice, unrelated)
    newest_similar = await evaluated(repository, alice, similar)

    memory = await repository.recent_evaluated_attempts(alice, same, uuid4(), MEMORY_SIZE)

    assert [past.attempt_id for past in memory] == [newest_similar, oldest_same]
    assert memory[0].levels == {"Discover": Level.SOLID}
