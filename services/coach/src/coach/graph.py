"""The evaluation pipeline as a LangGraph state graph.

retrieve -> grade -> verify -> (regrade -> verify, once, only if a criterion lacks evidence)
-> score -> follow_ups and coach in parallel -> persist, which emits the red flags and score once
stored

Progress is published as custom stream events; the coach summary streams through the
messages stream of the coach node.
"""

import operator
import time
from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum
from typing import Annotated, Literal, TypedDict
from uuid import UUID

import anyio
import structlog
from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph
from langgraph.runtime import Runtime

from coach.db import AttemptRepository
from coach.domain import CriterionResult, Evaluation, RedFlagHit, Scenario, Usage
from coach.grading import (
    CriterionGrade,
    FollowUpSet,
    GradeReport,
    RedFlagFinding,
    clean_follow_ups,
    grades_by_criterion,
    plain_text,
    unsupported_ids,
    verify_criteria,
    verify_red_flags,
    weakest,
)
from coach.llm import LanguageModels, ModelRole
from coach.memory import MEMORY_SIZE, PastAttempt
from coach.prompts import (
    PROMPT_VERSION,
    UserText,
    coach_messages,
    follow_up_messages,
    grading_messages,
)
from coach.scoring import compute_score

RETRIEVAL_TIMEOUT_SECONDS = 2.0
INTERNAL_FIELDS = {"input_tokens", "output_tokens", "cost_usd", "latency_ms", "trace_id"}

_log = structlog.get_logger()


class Stage(StrEnum):
    RETRIEVING = "retrieving"
    GRADING = "grading"
    VERIFYING = "verifying"
    REGRADING = "regrading"
    SCORING = "scoring"
    FOLLOW_UPS = "follow_ups"
    COACHING = "coaching"
    SAVING = "saving"


@dataclass(frozen=True, slots=True)
class GraphDeps:
    models: LanguageModels
    repository: AttemptRepository
    grader_model: str


class EvaluationState(TypedDict, total=False):
    user_id: UUID
    attempt_id: UUID
    scenario: Scenario
    user_text: UserText
    nonce: str
    started_at: float
    trace_id: str | None
    memory: list[PastAttempt]
    grades: dict[str, CriterionGrade]
    red_flag_findings: list[RedFlagFinding]
    criteria: list[CriterionResult]
    red_flags: list[RedFlagHit]
    regraded: bool
    score: int
    follow_ups: list[str]
    summary: str
    usage: Annotated[list[Usage], operator.add]


type EvaluationGraph = CompiledStateGraph[
    EvaluationState, GraphDeps, EvaluationState, EvaluationState
]


def _emit(event: str, data: object) -> None:
    get_stream_writer()({"event": event, "data": data})


def _emit_graded(scenario: Scenario, grades: dict[str, CriterionGrade]) -> None:
    for criterion in scenario.rubric.criteria:
        if grade := grades.get(criterion.id):
            _emit(
                "criterion",
                {
                    "phase": "graded",
                    "id": criterion.id,
                    "label": criterion.label,
                    "level": int(grade.level),
                    "rationale": grade.rationale,
                },
            )


async def retrieve(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    """Memory makes feedback better but is never required: on failure or slowness, grade
    without it."""
    _emit("stage", {"stage": Stage.RETRIEVING})
    try:
        with anyio.fail_after(RETRIEVAL_TIMEOUT_SECONDS):
            memory = await runtime.context.repository.recent_evaluated_attempts(
                state["user_id"], state["scenario"].id, state["attempt_id"], MEMORY_SIZE
            )
    except Exception as error:  # noqa: BLE001  # degrade to grading without memory
        _log.warning(
            "retrieval_failed", attempt_id=str(state["attempt_id"]), error=type(error).__name__
        )
        return {"memory": []}
    return {"memory": memory}


async def grade(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    _emit("stage", {"stage": Stage.GRADING})
    scenario = state["scenario"]
    messages = grading_messages(scenario, state["user_text"], state["nonce"])
    completion = await runtime.context.models.structured(ModelRole.GRADER, messages, GradeReport)
    grades = grades_by_criterion(completion.value, scenario.rubric)
    _emit_graded(scenario, grades)
    return {
        "grades": grades,
        "red_flag_findings": completion.value.red_flags,
        "usage": [completion.usage],
    }


def verify(state: EvaluationState) -> EvaluationState:
    _emit("stage", {"stage": Stage.VERIFYING})
    rubric, answer = state["scenario"].rubric, state["user_text"].answer
    criteria = verify_criteria(state["grades"], rubric, answer)
    for result in criteria:
        _emit("criterion", {"phase": "verified", **result.model_dump(mode="json")})
    return {
        "criteria": criteria,
        "red_flags": verify_red_flags(state["red_flag_findings"], rubric, answer),
    }


def after_verify(state: EvaluationState) -> Literal["regrade", "score"]:
    if state.get("regraded") or not unsupported_ids(state["criteria"]):
        return "score"
    return "regrade"


async def regrade(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    _emit("stage", {"stage": Stage.REGRADING})
    scenario, ids = state["scenario"], unsupported_ids(state["criteria"])
    messages = grading_messages(scenario, state["user_text"], state["nonce"], regrade_ids=ids)
    completion = await runtime.context.models.structured(ModelRole.GRADER, messages, GradeReport)
    regrades = {
        key: grade
        for key, grade in grades_by_criterion(completion.value, scenario.rubric).items()
        if key in ids
    }
    _emit_graded(scenario, regrades)
    return {
        "grades": {**state["grades"], **regrades},
        "regraded": True,
        "usage": [completion.usage],
    }


def score(state: EvaluationState) -> EvaluationState:
    _emit("stage", {"stage": Stage.SCORING})
    return {"score": compute_score(state["criteria"], len(state["red_flags"]))}


async def follow_ups(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    _emit("stage", {"stage": Stage.FOLLOW_UPS})
    gaps = weakest(state["criteria"])
    messages = follow_up_messages(state["scenario"], state["user_text"], gaps, state["nonce"])
    completion = await runtime.context.models.structured(ModelRole.COACH, messages, FollowUpSet)
    questions = clean_follow_ups(completion.value)
    _emit("follow_ups", {"questions": questions})
    return {"follow_ups": questions, "usage": [completion.usage]}


async def coach(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    _emit("stage", {"stage": Stage.COACHING})
    messages = coach_messages(
        state["scenario"],
        state["user_text"],
        state["criteria"],
        state["nonce"],
        memory=state["memory"],
    )
    completion = await runtime.context.models.text(ModelRole.COACH, messages)
    return {"summary": plain_text(completion.value), "usage": [completion.usage]}


def _evaluation(state: EvaluationState, grader_model: str) -> Evaluation:
    usage = state["usage"]
    return Evaluation(
        attempt_id=state["attempt_id"],
        score=state["score"],
        criteria=state["criteria"],
        red_flags=state["red_flags"],
        follow_ups=state["follow_ups"],
        summary=state["summary"],
        model=grader_model,
        prompt_version=PROMPT_VERSION,
        rubric_version=state["scenario"].rubric_version,
        input_tokens=sum(u.input_tokens for u in usage),
        output_tokens=sum(u.output_tokens for u in usage),
        cost_usd=sum((u.cost_usd for u in usage), Decimal(0)),
        latency_ms=round((time.monotonic() - state["started_at"]) * 1000),
        trace_id=state.get("trace_id"),
    )


async def persist(state: EvaluationState, runtime: Runtime[GraphDeps]) -> EvaluationState:
    _emit("stage", {"stage": Stage.SAVING})
    evaluation = _evaluation(state, runtime.context.grader_model)
    await runtime.context.repository.save_evaluation(state["user_id"], evaluation)
    _log.info(
        "evaluation_saved",
        attempt_id=str(evaluation.attempt_id),
        score=evaluation.score,
        latency_ms=evaluation.latency_ms,
        input_tokens=evaluation.input_tokens,
        output_tokens=evaluation.output_tokens,
        cost_usd=str(evaluation.cost_usd),
    )
    # The score reaches the client only once it is stored, so a failed save never shows a number.
    for hit in evaluation.red_flags:
        _emit("red_flag", hit.model_dump(mode="json"))
    _emit("score", {"score": evaluation.score})
    # Cost, tokens, latency and the trace id stay internal, as the database grants keep them.
    _emit("evaluation", evaluation.model_dump(mode="json", exclude=INTERNAL_FIELDS))
    return {}


def build_graph() -> EvaluationGraph:
    builder = StateGraph(EvaluationState, context_schema=GraphDeps)
    builder.add_node("retrieve", retrieve)
    builder.add_node("grade", grade)
    builder.add_node("verify", verify)
    builder.add_node("regrade", regrade)
    builder.add_node("score", score)
    builder.add_node("follow_ups", follow_ups)
    builder.add_node("coach", coach)
    builder.add_node("persist", persist)
    builder.add_edge(START, "retrieve")
    builder.add_edge("retrieve", "grade")
    builder.add_edge("grade", "verify")
    builder.add_conditional_edges("verify", after_verify)
    builder.add_edge("regrade", "verify")
    builder.add_edge("score", "follow_ups")
    builder.add_edge("score", "coach")
    builder.add_edge(["follow_ups", "coach"], "persist")
    builder.add_edge("persist", END)
    return builder.compile(name="evaluate_attempt")
