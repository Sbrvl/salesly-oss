"""Domain models shared by grading, scoring, persistence and the API."""

from datetime import datetime
from decimal import Decimal
from enum import IntEnum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

from coach.speech import DeliveryMetrics


class Level(IntEnum):
    MISSING = 0
    DEVELOPING = 1
    SOLID = 2
    STRONG = 3


class Criterion(BaseModel):
    id: str
    label: str
    description: str
    weight: float = Field(gt=0)


class RedFlag(BaseModel):
    id: str
    label: str


class Rubric(BaseModel):
    criteria: list[Criterion] = Field(min_length=1)
    red_flags: list[RedFlag] = Field(default_factory=list)


class Scenario(BaseModel):
    """Text fields keep their {product} and {product_summary} placeholders; the database's
    render_scenario_text() fills them for the user."""

    id: UUID
    slug: str
    title: str
    # Null only on archived pre-pivot rows (D21).
    call_stage: str | None = None
    product_area: str | None = None
    buyer_persona: str | None = None
    archived_at: datetime | None = None
    topic: str
    skill: str
    difficulty: int = Field(ge=1, le=3)
    situation: str
    prompt: str
    rubric: Rubric
    reference_answer: str | None
    rubric_version: int


ROLE_TITLE_LENGTH = (2, 60)


class Profile(BaseModel):
    """What the user sells and their role; practice needs all four required fields."""

    product_area: str | None = None
    role_title: str | None = None
    product_name: str | None = None
    product_summary: str | None = None
    context: str | None = None

    @property
    def complete(self) -> bool:
        low, high = ROLE_TITLE_LENGTH
        role = (self.role_title or "").strip()
        return bool(self.product_area and self.product_name and self.product_summary) and (
            low <= len(role) <= high
        )

    def texts(self) -> list[str]:
        """The free-text fields, which reach the model as user data."""
        fields = (self.role_title, self.product_name, self.product_summary, self.context)
        return [text for text in fields if text]


class PracticeRound(BaseModel):
    id: UUID
    scenario_ids: list[UUID]
    # Scenarios with a pending or evaluated attempt in this round; a failed one frees its moment.
    answered_scenario_ids: list[UUID]
    completed_at: datetime | None
    # Set when the user started another round before finishing this one.
    abandoned_at: datetime | None = None


class RoundMomentTakenError(Exception):
    """Another live attempt already answers this scenario in this round."""


class Evidence(BaseModel):
    """A verbatim span of the answer; start and end are character offsets into the original text."""

    quote: str
    start: int = Field(ge=0)
    end: int = Field(ge=0)


class CriterionResult(BaseModel):
    id: str
    label: str
    weight: float
    level: Level
    evidence: list[Evidence]
    rationale: str
    supported: bool


class RedFlagHit(BaseModel):
    id: str
    label: str
    evidence: list[Evidence]


class Usage(BaseModel):
    model: str
    input_tokens: int = 0
    output_tokens: int = 0
    cost_usd: Decimal = Decimal(0)


class NewAttempt(BaseModel):
    user_id: UUID
    scenario_id: UUID
    parent_attempt_id: UUID | None
    mode: Literal["text", "voice"]
    prompt: str
    answer: str
    speech: DeliveryMetrics | None = None
    round_id: UUID | None = None


class Evaluation(BaseModel):
    attempt_id: UUID
    score: int = Field(ge=0, le=100)
    criteria: list[CriterionResult]
    red_flags: list[RedFlagHit]
    follow_ups: list[str]
    summary: str
    model: str
    prompt_version: str
    rubric_version: int
    input_tokens: int
    output_tokens: int
    cost_usd: Decimal
    latency_ms: int
    trace_id: str | None
