"""Runs the evaluation graph for one admitted attempt and turns its stream into SSE events."""

import secrets
import time
from collections.abc import AsyncGenerator
from contextlib import aclosing
from dataclasses import dataclass
from typing import cast
from uuid import UUID

import anyio
import structlog
from fastapi.sse import ServerSentEvent
from langchain_core.callbacks import BaseCallbackHandler
from langfuse import Langfuse
from langfuse.langchain import CallbackHandler
from langgraph.types import StreamPart

from coach.db import AttemptRepository
from coach.domain import Scenario
from coach.graph import EvaluationGraph, EvaluationState, GraphDeps
from coach.prompts import UserText

FAILURE_MESSAGE = "The grader could not finish, so this attempt was not scored. Please try again."

_log = structlog.get_logger()


@dataclass(frozen=True, slots=True)
class AdmittedAttempt:
    user_id: UUID
    attempt_id: UUID
    scenario: Scenario
    user_text: UserText


def _tracing(attempt_id: UUID, enabled: bool) -> tuple[list[BaseCallbackHandler], str | None]:
    """Langfuse trace ids are derived from the attempt id, so a trace can be found from the row."""
    if not enabled:
        return [], None
    trace_id = Langfuse.create_trace_id(seed=str(attempt_id))
    return [CallbackHandler(trace_context={"trace_id": trace_id})], trace_id


def to_sse(part: StreamPart[EvaluationState, EvaluationState]) -> ServerSentEvent | None:
    if part["type"] == "custom":
        return ServerSentEvent(event=part["data"]["event"], data=part["data"]["data"])
    if part["type"] == "messages":
        chunk, metadata = part["data"]
        if metadata.get("langgraph_node") == "coach" and chunk.text:
            return ServerSentEvent(event="summary_delta", data={"text": chunk.text})
    return None


async def _mark_failed(repository: AttemptRepository, user_id: UUID, attempt_id: UUID) -> None:
    with anyio.CancelScope(shield=True):
        try:
            await repository.mark_failed(user_id, attempt_id)
        except Exception as error:  # noqa: BLE001  # the original failure is what gets reported
            _log.error("mark_failed_failed", attempt_id=str(attempt_id), error=type(error).__name__)


async def stream_evaluation(
    graph: EvaluationGraph, deps: GraphDeps, attempt: AdmittedAttempt, tracing_enabled: bool
) -> AsyncGenerator[ServerSentEvent]:
    attempt_id = attempt.attempt_id
    yield ServerSentEvent(
        event="attempt",
        data={"attempt_id": str(attempt_id), "scenario_id": str(attempt.scenario.id)},
    )
    callbacks, trace_id = _tracing(attempt_id, tracing_enabled)
    state: EvaluationState = {
        "user_id": attempt.user_id,
        "attempt_id": attempt_id,
        "scenario": attempt.scenario,
        "user_text": attempt.user_text,
        "nonce": secrets.token_hex(8),
        "started_at": time.monotonic(),
        "trace_id": trace_id,
    }
    stream = cast(
        "AsyncGenerator[StreamPart[EvaluationState, EvaluationState]]",
        graph.astream(
            state,
            config={"callbacks": callbacks},
            context=deps,
            stream_mode=["custom", "messages"],
            version="v2",
        ),
    )
    completed = failed = False
    # However the stream ends early (an error, cancellation, or aclose() raising GeneratorExit at
    # a yield after a disconnect), the finally block fails the attempt.
    try:
        async with aclosing(stream):
            async for part in stream:
                if (event := to_sse(part)) is not None:
                    yield event
        completed = True
    except Exception as error:  # noqa: BLE001  # any failure must end as an error event, never a score
        _log.error("evaluation_failed", attempt_id=str(attempt_id), error=type(error).__name__)
        failed = True
    finally:
        if not completed:
            if not failed:
                _log.info("evaluation_interrupted", attempt_id=str(attempt_id))
            await _mark_failed(deps.repository, attempt.user_id, attempt_id)
    if failed:
        yield ServerSentEvent(
            event="error", data={"code": "evaluation_failed", "message": FAILURE_MESSAGE}
        )
        yield ServerSentEvent(event="done", data={"status": "failed"})
        return
    yield ServerSentEvent(event="done", data={"status": "evaluated"})
