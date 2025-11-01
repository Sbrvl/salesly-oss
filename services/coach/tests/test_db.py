"""PostgresRepository against a recording connection: every user-data transaction is scoped."""

from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from decimal import Decimal
from typing import Any, Self, cast
from uuid import UUID, uuid4

import pytest
from psycopg_pool import AsyncConnectionPool

from coach.db import PostgresRepository
from coach.domain import Evaluation
from tests.fakes import text_attempt

SET_USER = "select set_config('app.user_id', %s, true)"


class RecordingCursor:
    def __init__(self, row: Any) -> None:
        self._row = row

    async def fetchone(self) -> Any:
        return self._row

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_: object) -> None:
        return None


class RecordingConnection:
    """Records each statement with whether it ran inside a transaction."""

    def __init__(self, log: list[tuple[bool, str, tuple[Any, ...]]], row: Any) -> None:
        self._log, self._row, self._in_transaction = log, row, False

    async def execute(self, sql: str, params: tuple[Any, ...] = ()) -> RecordingCursor:
        self._log.append((self._in_transaction, sql, params))
        return RecordingCursor(self._row)

    def cursor(self, **_: object) -> "RecordingConnection":
        return self

    async def fetchone(self) -> Any:
        return self._row

    @asynccontextmanager
    async def transaction(self) -> AsyncIterator[None]:
        self._in_transaction = True
        yield
        self._in_transaction = False

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_: object) -> None:
        return None


class RecordingPool:
    def __init__(self, row: Any) -> None:
        self.transactions: list[list[tuple[bool, str, tuple[Any, ...]]]] = []
        self._row = row

    @asynccontextmanager
    async def connection(self) -> AsyncIterator[RecordingConnection]:
        log: list[tuple[bool, str, tuple[Any, ...]]] = []
        self.transactions.append(log)
        yield RecordingConnection(log, self._row)


def repository(row: Any) -> tuple[PostgresRepository, RecordingPool]:
    pool = RecordingPool(row)
    return PostgresRepository(cast("AsyncConnectionPool[Any]", pool)), pool


def evaluation(attempt_id: UUID) -> Evaluation:
    return Evaluation(
        attempt_id=attempt_id,
        score=80,
        criteria=[],
        red_flags=[],
        follow_ups=[],
        summary="",
        model="m",
        prompt_version="v1",
        rubric_version=1,
        input_tokens=0,
        output_tokens=0,
        cost_usd=Decimal(0),
        latency_ms=0,
        trace_id=None,
    )


async def test_every_user_data_call_scopes_its_transaction_first() -> None:
    user_id, attempt_id = uuid4(), uuid4()
    calls: list[tuple[Any, Callable[[PostgresRepository], Awaitable[object]]]] = [
        ((0,), lambda repo: repo.create_attempt(text_attempt(user_id, uuid4()), daily_limit=0)),
        (None, lambda repo: repo.parent_follow_ups(user_id, uuid4(), attempt_id)),
        (None, lambda repo: repo.save_evaluation(user_id, evaluation(attempt_id))),
        (None, lambda repo: repo.mark_failed(user_id, attempt_id)),
        ((0, None), lambda repo: repo.reserve_transcription(user_id, daily_limit=1)),
    ]
    for row, call in calls:
        repo, pool = repository(row)
        await call(repo)
        [statements] = pool.transactions
        assert statements[0] == (True, SET_USER, (str(user_id),))
        assert all(in_transaction for in_transaction, _, _ in statements)


async def test_profile_lookup_is_scoped() -> None:
    user_id = uuid4()
    repo, pool = repository(None)
    assert await repo.load_profile(user_id) is None
    assert pool.transactions[0][0] == (True, SET_USER, (str(user_id),))


@pytest.mark.parametrize(
    ("row", "expected"), [(None, None), ((["Who decides?"],), ["Who decides?"])]
)
async def test_parent_lookup_matches_user_and_scenario(
    row: Any, expected: list[str] | None
) -> None:
    user_id, scenario_id, attempt_id = uuid4(), uuid4(), uuid4()
    repo, pool = repository(row)
    assert await repo.parent_follow_ups(user_id, scenario_id, attempt_id) == expected
    _, sql, params = pool.transactions[0][1]
    assert "a.user_id = %s and a.scenario_id = %s" in sql
    assert params == (attempt_id, user_id, scenario_id)


async def test_global_count_uses_the_security_definer_function() -> None:
    repo, pool = repository((7,))
    assert await repo.count_recent_attempts() == 7
    assert pool.transactions == [[(False, "select public.count_attempts_last_24h()", ())]]
