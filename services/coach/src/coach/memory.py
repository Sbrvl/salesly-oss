"""Progress memory: which past attempts the coach sees, and how they are described."""

from collections.abc import Sequence
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, TypeAdapter

from coach.domain import CriterionResult, Level
from coach.grading import weakest

MEMORY_SIZE = 3
CANDIDATE_POOL = 30
# With bge-small, roughly the closest tenth of same-kind scenario pairs in the seed data.
MIN_SCENARIO_SIMILARITY = 0.8
# Below this an answer and a scenario are about different things; an anchor would mislead.
MIN_REFERENCE_SIMILARITY = 0.75

_CRITERIA = TypeAdapter(list[CriterionResult])


class ReferenceAnswer(BaseModel):
    scenario_title: str
    answer: str
    similarity: float


class PastAttempt(BaseModel):
    attempt_id: UUID
    scenario_id: UUID
    scenario_title: str
    score: int
    created_at: datetime
    similarity: float | None
    weakest: list[str]


def useful_reference(reference: ReferenceAnswer | None) -> ReferenceAnswer | None:
    if reference is None or reference.similarity < MIN_REFERENCE_SIMILARITY:
        return None
    return reference


def weakest_labels(stored_criteria: object, count: int = 2) -> list[str]:
    """Labels of the criteria a past evaluation found Missing or Developing, weakest first."""
    criteria = _CRITERIA.validate_python(stored_criteria)
    gaps = [c for c in criteria if c.level <= Level.DEVELOPING]
    return [c.label for c in weakest(gaps, count)]


def choose_memory(
    candidates: Sequence[PastAttempt], scenario_id: UUID, size: int = MEMORY_SIZE
) -> list[PastAttempt]:
    """The most recent attempts on this scenario or on clearly similar ones."""
    relevant = [
        c
        for c in candidates
        if c.scenario_id == scenario_id
        or (c.similarity is not None and c.similarity >= MIN_SCENARIO_SIMILARITY)
    ]
    return sorted(relevant, key=lambda c: c.created_at, reverse=True)[:size]


def format_memory(memory: Sequence[PastAttempt], scenario_id: UUID) -> str:
    lines = []
    for past in memory:
        where = "this scenario" if past.scenario_id == scenario_id else f'"{past.scenario_title}"'
        gaps = ", ".join(past.weakest) or "none"
        lines.append(f"- {past.created_at:%Y-%m-%d}, {where}: {past.score}/100; weakest: {gaps}")
    return "\n".join(lines)
