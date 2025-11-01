"""Runs the evaluation graph for one admitted attempt and turns its stream into SSE events."""

import asyncio
import secrets
import time
from collections.abc import AsyncGenerator
from dataclasses import dataclass
from typing import cast
from uuid import UUID

import anyio
import structlog
from anyio.streams.memory import MemoryObjectSendStream
from fastapi.sse import ServerSentEvent
from langchain_core.callbacks import BaseCallbackHandler
from langfuse import Langfuse
from langfuse.langchain import CallbackHandler
from langgraph.types import StreamPart

from coach.db import AttemptRepository
from coach.domain import Scenario
from coach.grading import plain_text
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
            return ServerSentEvent(event="summary_delta", data={"text": plain_text(chunk.text)})
    return None


async def _mark_failed(repository: AttemptRepository, user_id: UUID, attempt_id: UUID) -> None:
    with anyio.CancelScope(shield=True):
        try:
            await repository.mark_failed(user_id, attempt_id)
        except Exception as error:  # noqa: BLE001  # the original failure is what gets reported
            _log.error("mark_failed_failed", attempt_id=str(attempt_id), error=type(error).__name__)


async def _run_graph(
    graph: EvaluationGraph,
    deps: GraphDeps,
    state: EvaluationState,
    callbacks: list[BaseCallbackHandler],
    events: MemoryObjectSendStream[ServerSentEvent],
) -> None:
    async with events:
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
        async for part in stream:
            if (event := to_sse(part)) is not None:
                await events.send(event)


async def _stop(task: asyncio.Task[None]) -> None:
    """Cancel the graph once and wait, shielded, until its model calls have unwound."""
    task.cancel()
    with anyio.CancelScope(shield=True):
        await asyncio.gather(task, return_exceptions=True)


async def stream_evaluation(
    graph: EvaluationGraph, deps: GraphDeps, attempt: AdmittedAttempt, tracing_enabled: bool
) -> AsyncGenerator[ServerSentEvent]:
    attempt_id = attempt.attempt_id
    task: asyncio.Task[None] | None = None
    completed = failed = False
    # The guard covers every step, the first yield included: however the stream ends early (an
    # error, a cancellation, or aclose() raising GeneratorExit at a yield after a disconnect),
    # the graph is stopped and the attempt failed.
    try:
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
        # The graph runs in a task this generator owns, so a disconnect cannot interrupt the
        # graph's own teardown: the task is cancelled once and awaited to the end below.
        send, receive = anyio.create_memory_object_stream[ServerSentEvent]()
        task = asyncio.create_task(_run_graph(graph, deps, state, callbacks, send))
        async with receive:
            async for event in receive:
                yield event
        await task
        completed = True
    except Exception as error:  # noqa: BLE001  # any failure must end as an error event, never a score
        _log.error("evaluation_failed", attempt_id=str(attempt_id), error=type(error).__name__)
        failed = True
    finally:
        if task is not None:
            await _stop(task)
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
