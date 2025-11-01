from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from coach.domain import CriterionResult, Level
from coach.memory import (
    MEMORY_SIZE,
    MIN_REFERENCE_SIMILARITY,
    MIN_SCENARIO_SIMILARITY,
    PastAttempt,
    ReferenceAnswer,
    choose_memory,
    format_memory,
    useful_reference,
    weakest_labels,
)

SCENARIO = uuid4()
NOW = datetime(2026, 12, 19, tzinfo=UTC)


def past(
    scenario_id: UUID,
    days_ago: int,
    similarity: float | None = None,
    weakest: list[str] | None = None,
) -> PastAttempt:
    return PastAttempt(
        attempt_id=uuid4(),
        scenario_id=scenario_id,
        scenario_title="Too expensive",
        score=60,
        created_at=NOW - timedelta(days=days_ago),
        similarity=similarity,
        weakest=weakest or [],
    )


def stored(label: str, level: Level, weight: float = 1) -> dict[str, object]:
    return CriterionResult(
        id=label.lower(),
        label=label,
        weight=weight,
        level=level,
        evidence=[],
        rationale="",
        supported=True,
    ).model_dump(mode="json")


def test_weakest_labels_lists_missing_and_developing_criteria_weakest_first() -> None:
    criteria = [
        stored("Acknowledge", Level.STRONG),
        stored("Discover", Level.DEVELOPING, 2),
        stored("Value", Level.MISSING),
        stored("Close", Level.DEVELOPING, 1),
    ]
    assert weakest_labels(criteria) == ["Value", "Discover"]


def test_weakest_labels_is_empty_when_nothing_is_weak() -> None:
    assert weakest_labels([stored("Acknowledge", Level.SOLID)]) == []


def test_choose_memory_keeps_same_or_similar_scenarios_most_recent_first() -> None:
    same_old = past(SCENARIO, 10)
    similar = past(uuid4(), 1, MIN_SCENARIO_SIMILARITY)
    dissimilar = past(uuid4(), 0, MIN_SCENARIO_SIMILARITY - 0.01)
    unembedded = past(uuid4(), 0, None)
    chosen = choose_memory([same_old, similar, dissimilar, unembedded], SCENARIO)
    assert chosen == [similar, same_old]


def test_choose_memory_returns_at_most_three() -> None:
    candidates = [past(SCENARIO, days) for days in range(6)]
    assert choose_memory(candidates, SCENARIO) == candidates[:MEMORY_SIZE]


def test_format_memory_names_other_scenarios_and_gaps() -> None:
    lines = format_memory(
        [past(SCENARIO, 1, weakest=["Discover"]), past(uuid4(), 2, 0.9)], SCENARIO
    ).splitlines()
    assert lines == [
        "- 2026-12-18, this scenario: 60/100; weakest: Discover",
        '- 2026-12-17, "Too expensive": 60/100; weakest: none',
    ]


def test_a_distant_reference_answer_is_not_used_as_an_anchor() -> None:
    close = ReferenceAnswer(scenario_title="t", answer="a", similarity=MIN_REFERENCE_SIMILARITY)
    distant = close.model_copy(update={"similarity": MIN_REFERENCE_SIMILARITY - 0.01})
    assert useful_reference(close) == close
    assert useful_reference(distant) is None
    assert useful_reference(None) is None
