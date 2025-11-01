"""Domain models shared by grading, scoring, persistence and the API."""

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
    id: UUID
    slug: str
    kind: Literal["sales", "interview"]
    title: str
    topic: str
    skill: str
    difficulty: int = Field(ge=1, le=3)
    situation: str
    prompt: str
    rubric: Rubric
    reference_answer: str | None
    rubric_version: int


class Profile(BaseModel):
    focus: str | None
    role_title: str | None
    context: str | None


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
