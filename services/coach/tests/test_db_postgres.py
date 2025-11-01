"""PostgresRepository against a real database, run with `uv run pytest -m db`.

DATABASE_URL connects as salesly_coach (row-level security applies, as in production) and
ADMIN_DATABASE_URL as postgres, only to create and remove test users and scenario embeddings.
Skipped unless both are set; CI runs it against the local Supabase database.
"""

import asyncio
import os
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import psycopg
import pytest

from coach.db import (
    _COMPLETE_ROUND,
    _LOCK_ROUND,
    _MARK_EVALUATED,
    _SET_USER,
    PostgresRepository,
    open_pool,
)
from coach.domain import CriterionResult, Evaluation, Level, RoundMomentTakenError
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


async def evaluated(
    repository: PostgresRepository, user_id: UUID, scenario_id: UUID, round_id: UUID | None = None
) -> UUID:
    attempt = text_attempt(user_id, scenario_id).model_copy(update={"round_id": round_id})
    attempt_id = await repository.create_attempt(attempt, daily_limit=100)
    assert attempt_id is not None
    await repository.save_evaluation(user_id, evaluation(attempt_id))
    return attempt_id


def evaluation(attempt_id: UUID) -> Evaluation:
    criterion = CriterionResult(
        id="discover",
        label="Discover",
        weight=1,
        level=Level.SOLID,
        evidence=[],
        rationale="",
        supported=True,
    )
    return Evaluation(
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
    )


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


async def test_scenarios_load_with_stage_area_persona_and_archive_state(
    repository: PostgresRepository, admin: psycopg.AsyncConnection[Any]
) -> None:
    cursor = await admin.execute(
        "select (select id from public.scenarios where archived_at is null order by slug limit 1),"
        " (select id from public.scenarios where archived_at is not null order by slug limit 1)"
    )
    row = await cursor.fetchone()
    assert row is not None
    active = await repository.load_scenario(row[0])
    archived = await repository.load_scenario(row[1])
    assert active is not None
    assert archived is not None
    assert active.call_stage
    assert active.product_area
    assert active.buyer_persona
    assert active.archived_at is None
    assert archived.archived_at is not None


async def test_render_scenario_text_is_the_database_function(
    repository: PostgresRepository,
) -> None:
    rendered = await repository.render_scenario_text(
        "Why {product}? {product_summary}. {other}", "Northwind", "A vector DB for search"
    )
    assert rendered == "Why Northwind? A vector DB for search. {other}"


async def new_round(
    admin: psycopg.AsyncConnection[Any], user_id: UUID, scenario_ids: list[UUID]
) -> UUID:
    cursor = await admin.execute(
        "insert into public.practice_rounds (user_id, seed, size, scenario_ids)"
        " values (%s, 1, %s, %s) returning id",
        (user_id, len(scenario_ids), scenario_ids),
    )
    row = await cursor.fetchone()
    assert row is not None
    return UUID(str(row[0]))


async def test_the_last_evaluated_attempt_completes_the_round(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, bob = users
    first, second, _ = scenarios
    round_id = await new_round(admin, alice, scenarios)

    assert await repository.load_round(bob, round_id) is None
    await evaluated(repository, alice, first, round_id)
    await evaluated(repository, alice, second, round_id)
    partial = await repository.load_round(alice, round_id)
    assert partial is not None
    assert sorted(partial.answered_scenario_ids) == sorted([first, second])
    assert partial.completed_at is None

    await evaluated(repository, alice, scenarios[2], round_id)
    done = await repository.load_round(alice, round_id)
    assert done is not None
    assert done.completed_at is not None


async def test_a_live_attempt_holds_its_round_moment(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, _ = users
    round_id = await new_round(admin, alice, scenarios)
    attempt = text_attempt(alice, scenarios[0]).model_copy(update={"round_id": round_id})
    pending = await repository.create_attempt(attempt, daily_limit=100)
    assert pending is not None

    with pytest.raises(RoundMomentTakenError):
        await repository.create_attempt(attempt, daily_limit=100)

    await repository.mark_failed(alice, pending)
    assert await repository.create_attempt(attempt, daily_limit=100) is not None


async def test_attempt_status_is_read_only_by_its_owner(
    repository: PostgresRepository, users: tuple[UUID, UUID], scenarios: list[UUID]
) -> None:
    alice, bob = users
    attempt_id = await repository.create_attempt(text_attempt(alice, scenarios[0]), 100)
    assert attempt_id is not None
    assert await repository.attempt_status(alice, attempt_id) == "pending"
    assert await repository.attempt_status(bob, attempt_id) is None
    await repository.mark_failed(alice, attempt_id)
    assert await repository.attempt_status(alice, attempt_id) == "failed"


async def test_evaluations_finishing_a_round_together_still_complete_it(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, _ = users
    first, second, third = scenarios
    round_id = await new_round(admin, alice, scenarios)
    await evaluated(repository, alice, first, round_id)
    racing = []
    for scenario_id in (second, third):
        attempt = text_attempt(alice, scenario_id).model_copy(update={"round_id": round_id})
        attempt_id = await repository.create_attempt(attempt, daily_limit=100)
        assert attempt_id is not None
        racing.append(attempt_id)

    # Transaction A, on its own connection: the start of save_evaluation for the second moment.
    async with await psycopg.AsyncConnection.connect(COACH_URL) as conn:
        async with conn.transaction():
            await conn.execute(_SET_USER, (str(alice),))
            await conn.execute(_LOCK_ROUND, (racing[0],))
            await conn.execute(_MARK_EVALUATED, (racing[0],))
            # Transaction B evaluates the third moment meanwhile and must wait for A.
            other = asyncio.create_task(repository.save_evaluation(alice, evaluation(racing[1])))
            await asyncio.sleep(0.5)
            assert not other.done(), "the second evaluation did not wait for the round lock"
            await conn.execute(_COMPLETE_ROUND, (racing[0],))
        await other

    done = await repository.load_round(alice, round_id)
    assert done is not None
    assert done.completed_at is not None


async def test_a_moment_archived_after_the_round_started_is_skipped(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, _ = users
    first, second, retired = scenarios
    round_id = await new_round(admin, alice, scenarios)
    archive = "update public.scenarios set archived_at = %s where id = %s"
    await admin.execute(archive, (datetime.now(UTC), retired))
    try:
        await evaluated(repository, alice, first, round_id)
        await evaluated(repository, alice, second, round_id)
    finally:
        await admin.execute(archive, (None, retired))

    done = await repository.load_round(alice, round_id)
    assert done is not None
    assert done.completed_at is not None


async def test_a_stale_pending_attempt_frees_its_round_moment(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, _ = users
    round_id = await new_round(admin, alice, scenarios)
    attempt = text_attempt(alice, scenarios[0]).model_copy(update={"round_id": round_id})
    stale = await repository.create_attempt(attempt, daily_limit=100)
    assert stale is not None
    # As if the evaluation died without marking it: older than the pending timeout.
    await admin.execute(
        "update public.attempts set created_at = now() - interval '16 minutes' where id = %s",
        (stale,),
    )

    open_round = await repository.load_round(alice, round_id)
    assert open_round is not None
    assert open_round.answered_scenario_ids == []
    assert await repository.create_attempt(attempt, daily_limit=100) is not None
    cursor = await admin.execute("select status::text from public.attempts where id = %s", (stale,))
    assert await cursor.fetchone() == ("failed",)


async def test_starting_a_round_abandons_the_open_one(
    repository: PostgresRepository,
    admin: psycopg.AsyncConnection[Any],
    users: tuple[UUID, UUID],
    scenarios: list[UUID],
) -> None:
    alice, _ = users
    first = await new_round(admin, alice, scenarios)
    await new_round(admin, alice, scenarios)

    abandoned = await repository.load_round(alice, first)
    assert abandoned is not None
    assert abandoned.abandoned_at is not None
    assert abandoned.completed_at is None
