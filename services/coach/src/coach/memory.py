"""Progress memory: which past attempts the coach sees, and how they are described."""

from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, TypeAdapter

from coach.domain import CriterionResult, Level

MEMORY_SIZE = 3
# Measured with BAAI/bge-small-en-v1.5 on the 83 seed scenarios (title, situation and prompt):
# same-kind pairs p50 0.668, p90 0.747, p99 0.819, max 0.911; cross-kind pairs max 0.761.
# At 0.8, 38 of 1987 same-kind pairs pass (27 scenarios have a neighbour, at most 9) and every
# one is the same objection in other words, e.g. "just renewed with the current supplier" and
# "we just renewed with our vendor" (0.888). No cross-kind pair passes.
MIN_SCENARIO_SIMILARITY = 0.8

_CRITERIA = TypeAdapter(list[CriterionResult])


class PastAttempt(BaseModel):
    attempt_id: UUID
    scenario_id: UUID
    scenario_title: str
    created_at: datetime
    levels: dict[str, Level]


def criterion_levels(stored_criteria: object) -> dict[str, Level]:
    """Each criterion label of a stored evaluation with its level, in rubric order."""
    return {c.label: c.level for c in _CRITERIA.validate_python(stored_criteria)}


def format_memory(memory: Sequence[PastAttempt], scenario_id: UUID) -> str:
    """Levels per criterion, never scores: the coach must not talk about numbers."""
    lines = []
    for past in memory:
        where = "this scenario" if past.scenario_id == scenario_id else f'"{past.scenario_title}"'
        levels = ", ".join(f"{label} {level.name.lower()}" for label, level in past.levels.items())
        lines.append(f"- {past.created_at:%Y-%m-%d}, {where}: {levels or 'no criteria'}")
    return "\n".join(lines)
