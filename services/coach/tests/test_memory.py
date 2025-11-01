from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from coach.domain import CriterionResult, Level
from coach.memory import PastAttempt, criterion_levels, format_memory

SCENARIO = uuid4()
NOW = datetime(2026, 12, 19, tzinfo=UTC)


def stored(label: str, level: Level) -> dict[str, object]:
    return CriterionResult(
        id=label.lower(),
        label=label,
        weight=1,
        level=level,
        evidence=[],
        rationale="",
        supported=True,
    ).model_dump(mode="json")


def past(scenario_id: UUID, days_ago: int, levels: dict[str, Level]) -> PastAttempt:
    return PastAttempt(
        attempt_id=uuid4(),
        scenario_id=scenario_id,
        scenario_title="Too expensive",
        created_at=NOW - timedelta(days=days_ago),
        levels=levels,
    )


def test_criterion_levels_keeps_every_criterion_in_rubric_order() -> None:
    criteria = [stored("Acknowledge", Level.STRONG), stored("Discover", Level.MISSING)]
    assert criterion_levels(criteria) == {"Acknowledge": Level.STRONG, "Discover": Level.MISSING}


def test_format_memory_gives_levels_per_criterion_and_no_score() -> None:
    memory = [
        past(SCENARIO, 1, {"Acknowledge": Level.SOLID, "Discover": Level.DEVELOPING}),
        past(uuid4(), 2, {}),
    ]
    assert format_memory(memory, SCENARIO).splitlines() == [
        "- 2026-12-18, this scenario: Acknowledge solid, Discover developing",
        '- 2026-12-17, "Too expensive": no criteria',
    ]
