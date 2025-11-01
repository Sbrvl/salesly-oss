"""Runs the evaluation graph for one admitted attempt and turns its stream into SSE events.

GradingJobs runs each evaluation as a server-side task that outlives the request: a client that
disconnects (a reload, a dropped network) does not throw away a paid model call, and a reconnect
replays the stored events. Only a graceful shutdown or the deadline stop an evaluation, and both
fail the attempt; a crash leaves it pending until the stale-pending timeout fails it.
"""

import asyncio
import secrets
import time
from collections.abc import AsyncGenerator
from contextlib import aclosing
from dataclasses import dataclass, field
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


FAILED_EVENTS = (
    ServerSentEvent(event="error", data={"code": "evaluation_failed", "message": FAILURE_MESSAGE}),
    ServerSentEvent(event="done", data={"status": "failed"}),
)
# A finished evaluation's events stay replayable this long, for a client that reconnects late.
KEEP_FINISHED_SECONDS = 600.0


@dataclass(slots=True)
class _Job:
    user_id: UUID
    events: list[ServerSentEvent] = field(default_factory=list)
    finished: bool = False
    # Replaced after every change, so a follower waits on the one it saw last.
    changed: anyio.Event = field(default_factory=anyio.Event)

    def notify(self) -> None:
        self.changed.set()
        self.changed = anyio.Event()


class GradingJobs:
    """The evaluations this process is running, each replayable by its owner while it is kept.

    shortcut: the replay buffer lives in this process; with several coach instances a reconnect
    that lands on another one gets only the stored status. Move it to Postgres or Redis then.
    """

    def __init__(self, deadline_seconds: float) -> None:
        self._deadline = deadline_seconds
        self._jobs: dict[UUID, _Job] = {}
        self._tasks: set[asyncio.Task[None]] = set()

    def start(
        self, attempt: AdmittedAttempt, events: AsyncGenerator[ServerSentEvent]
    ) -> AsyncGenerator[ServerSentEvent]:
        """Runs the evaluation in its own task; returns a follower of its events."""
        job = _Job(attempt.user_id)
        self._jobs[attempt.attempt_id] = job
        task = asyncio.create_task(self._run(attempt.attempt_id, job, events))
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return self._replay(job)

    async def _run(
        self, attempt_id: UUID, job: _Job, events: AsyncGenerator[ServerSentEvent]
    ) -> None:
        try:
            # Past the deadline the evaluation is cancelled; stream_evaluation fails the attempt.
            with anyio.move_on_after(self._deadline) as scope:
                async with aclosing(events):
                    async for event in events:
                        job.events.append(event)
                        job.notify()
            if scope.cancelled_caught:
                _log.error("evaluation_deadline", attempt_id=str(attempt_id))
        finally:
            if not job.events or job.events[-1].event != "done":
                job.events.extend(FAILED_EVENTS)
            job.finished = True
            job.notify()
            asyncio.get_running_loop().call_later(
                KEEP_FINISHED_SECONDS, self._jobs.pop, attempt_id, None
            )

    def follow(self, user_id: UUID, attempt_id: UUID) -> AsyncGenerator[ServerSentEvent] | None:
        """Every event so far, then the rest as they come; None when no job here is the user's."""
        job = self._jobs.get(attempt_id)
        if job is None or job.user_id != user_id:
            return None
        return self._replay(job)

    @staticmethod
    async def _replay(job: _Job) -> AsyncGenerator[ServerSentEvent]:
        sent = 0
        while True:
            changed = job.changed
            while sent < len(job.events):
                yield job.events[sent]
                sent += 1
            if job.finished:
                return
            await changed.wait()

    async def shutdown(self) -> None:
        """Stop every running evaluation; each fails its attempt before this returns."""
        tasks = list(self._tasks)
        for task in tasks:
            task.cancel()
        with anyio.CancelScope(shield=True):
            await asyncio.gather(*tasks, return_exceptions=True)
