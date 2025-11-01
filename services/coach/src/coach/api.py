"""HTTP surface: health, public configuration, and the streamed attempt evaluation."""

import re
import unicodedata
from collections.abc import AsyncIterable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from typing import Annotated, Literal, Self
from uuid import UUID

import anyio
import structlog
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel, ConfigDict, StringConstraints, field_validator, model_validator

from coach.auth import AuthenticatedUser, InvalidTokenError, KeySetUnavailableError, TokenVerifier
from coach.config import Settings
from coach.db import AttemptRepository
from coach.domain import NewAttempt, RoundMomentTakenError
from coach.graph import EvaluationGraph, GraphDeps
from coach.injection import find_injections
from coach.llm import estimated_attempt_cost
from coach.prompts import UserText
from coach.runner import AdmittedAttempt, GradingJobs, stream_evaluation
from coach.speech import DeliveryMetrics
from coach.stt import Transcriber

DB_MAX_ANSWER_CHARS = 6000
# Below this an answer cannot show any criterion; refused before quota use or a model call.
MIN_ANSWER_WORDS = 12
# The web app counts words with the same rule (apps/web/lib/schemas.ts countWords): split on
# Unicode whitespace plus the zero-width space and BOM, and count tokens holding a letter or digit.
_WORD_SEPARATORS = re.compile(
    r"[\t\n\v\f\r \x1c-\x1f\x85\xa0\N{OGHAM SPACE MARK}\N{EN QUAD}-\N{ZERO WIDTH SPACE}"
    r"\N{LINE SEPARATOR}\N{PARAGRAPH SEPARATOR}\N{NARROW NO-BREAK SPACE}"
    r"\N{MEDIUM MATHEMATICAL SPACE}\N{IDEOGRAPHIC SPACE}\N{ZERO WIDTH NO-BREAK SPACE}]+"
)
MAX_PROMPT_CHARS = 2000
# Each transcription holds its audio in memory while the provider works, so a process runs only
# this many at once.
MAX_CONCURRENT_TRANSCRIPTIONS = 4
# shortcut: the global window frees capacity gradually; an hour is advice, not a computed
# reset time. Compute it from the oldest counted attempt if clients need it exact.
GLOBAL_RETRY_AFTER = timedelta(hours=1)
GLOBAL_LIMIT_MESSAGE = "the coach has reached today's attempt budget for everyone; try again later"

_log = structlog.get_logger()
router = APIRouter()


@dataclass(frozen=True, slots=True)
class Services:
    settings: Settings
    repository: AttemptRepository
    verifier: TokenVerifier
    graph: EvaluationGraph
    graph_deps: GraphDeps
    grading: GradingJobs
    transcriber: Transcriber | None = None
    transcription_slots: anyio.Semaphore = field(
        default_factory=lambda: anyio.Semaphore(MAX_CONCURRENT_TRANSCRIPTIONS)
    )


class LimitReachedError(Exception):
    """A quota refused the request: answered 429 with Retry-After and resets_at."""

    def __init__(self, detail: str, resets_at: datetime) -> None:
        super().__init__(detail)
        self.detail = detail
        self.resets_at = resets_at


class AttemptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenario_id: UUID
    mode: Literal["text", "voice"]
    # Kept exactly as typed (only NFC-normalised): evidence offsets index this text.
    answer: Annotated[str, StringConstraints(min_length=1, max_length=DB_MAX_ANSWER_CHARS)]
    prompt: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_PROMPT_CHARS)
        ]
        | None
    ) = None
    parent_attempt_id: UUID | None = None
    # A random round this answer belongs to (practice_rounds); validated before any model call.
    round_id: UUID | None = None
    # Delivery metrics from /v1/transcriptions; stored with a voice attempt, never scored.
    speech: DeliveryMetrics | None = None

    @model_validator(mode="after")
    def _speech_matches_mode(self) -> Self:
        if (self.mode == "voice") != (self.speech is not None):
            raise ValueError("speech is required for voice answers and not allowed for text")
        return self

    @field_validator("answer", "prompt")
    @classmethod
    def _nfc(cls, text: str | None) -> str | None:
        """One canonical form, so quotes match and stored offsets mean the same everywhere."""
        if text is not None and not text.strip():
            raise ValueError("must not be blank")
        return None if text is None else unicodedata.normalize("NFC", text)


class CoachConfig(BaseModel):
    grader_model: str
    coach_model: str
    voice_enabled: bool
    daily_attempt_limit: int
    max_answer_chars: int
    min_answer_words: int
    estimated_cost_usd_per_attempt: Decimal


def get_services(request: Request) -> Services:
    services: Services = request.app.state.services
    return services


ServicesDep = Annotated[Services, Depends(get_services)]


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED, detail=detail, headers={"WWW-Authenticate": "Bearer"}
    )


async def current_user(
    services: ServicesDep, authorization: Annotated[str | None, Header()] = None
) -> AuthenticatedUser:
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise _unauthorized("missing bearer token")
    try:
        return await anyio.to_thread.run_sync(services.verifier.verify, token)
    except InvalidTokenError:
        raise _unauthorized("invalid token") from None
    except KeySetUnavailableError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, detail="cannot verify tokens right now"
        ) from None


CurrentUser = Annotated[AuthenticatedUser, Depends(current_user)]


def _refuse(code: int, detail: str) -> HTTPException:
    return HTTPException(code, detail=detail)


async def _check_round(
    repository: AttemptRepository, user_id: UUID, round_id: UUID, scenario_id: UUID
) -> None:
    practice_round = await repository.load_round(user_id, round_id)
    if practice_round is None:
        raise _refuse(status.HTTP_403_FORBIDDEN, "round is not yours")
    if practice_round.completed_at is not None:
        raise _refuse(status.HTTP_409_CONFLICT, "round is complete")
    if practice_round.abandoned_at is not None:
        raise _refuse(status.HTTP_409_CONFLICT, "round is abandoned")
    if scenario_id not in practice_round.scenario_ids:
        raise _refuse(status.HTTP_422_UNPROCESSABLE_CONTENT, "scenario is not in this round")
    if scenario_id in practice_round.answered_scenario_ids:
        raise _refuse(status.HTTP_409_CONFLICT, "scenario already answered in this round")


async def _question(
    body: AttemptRequest,
    user: AuthenticatedUser,
    scenario_id: UUID,
    scenario_prompt: str,
    repository: AttemptRepository,
) -> str:
    """The buyer's line as rendered for this user, or one of the parent evaluation's
    follow-ups; stored on the attempt as the exact line answered."""
    parent = body.parent_attempt_id
    if parent is None:
        if body.prompt is not None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="prompt is only accepted with parent_attempt_id",
            )
        return scenario_prompt
    follow_ups = await repository.parent_follow_ups(user.id, scenario_id, parent)
    if follow_ups is None:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            detail="parent attempt is not yours or belongs to another scenario",
        )
    if body.prompt is None:
        return scenario_prompt
    if body.prompt not in [unicodedata.normalize("NFC", q.strip()) for q in follow_ups]:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="prompt must be one of the parent attempt's follow-up questions",
        )
    return body.prompt


def count_words(text: str) -> int:
    """Tokens between separators that hold at least one letter or digit, so "..." is no word."""
    return sum(
        1
        for token in _WORD_SEPARATORS.split(text)
        if any(unicodedata.category(char)[0] in "LN" for char in token)
    )


async def admit_attempt(
    body: AttemptRequest, user: CurrentUser, services: ServicesDep
) -> AdmittedAttempt:
    """Every check that can refuse an attempt runs here, before the stream and any model call."""
    settings, repository = services.settings, services.repository
    if count_words(body.answer) < MIN_ANSWER_WORDS:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"answer has fewer than {MIN_ANSWER_WORDS} words",
        )
    if len(body.answer) > settings.max_answer_chars:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"answer is longer than {settings.max_answer_chars} characters",
        )
    # Personalisation is required, and the product reaches the model, so it is checked first.
    profile = await repository.load_profile(user.id)
    if profile is None or not profile.complete:
        raise _refuse(status.HTTP_409_CONFLICT, "profile incomplete")
    if any(find_injections(text) for text in profile.texts()):
        raise _refuse(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "profile contains instructions to the grader"
        )
    scenario = await repository.load_scenario(body.scenario_id)
    if scenario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="unknown scenario")
    if scenario.archived_at is not None:
        raise _refuse(status.HTTP_422_UNPROCESSABLE_CONTENT, "scenario is archived")
    if body.round_id is not None:
        if body.parent_attempt_id is not None:
            # A follow-up line is easier or different; it cannot stand in for the round's moment.
            raise _refuse(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "a round moment answers the scenario's own line",
            )
        await _check_round(repository, user.id, body.round_id, scenario.id)
    rendered = await repository.render_scenario_text(
        scenario.prompt, profile.product_name, profile.product_summary
    )
    question = await _question(body, user, scenario.id, rendered, repository)
    parent = body.parent_attempt_id
    new_attempt = NewAttempt(
        user_id=user.id,
        scenario_id=scenario.id,
        parent_attempt_id=parent,
        mode=body.mode,
        prompt=question,
        answer=body.answer,
        speech=body.speech,
        round_id=body.round_id,
    )
    # shortcut: checked without a lock, so concurrent requests can pass the budget by a few
    # attempts; a budget, not a quota, so that is acceptable until it needs to be exact.
    if await repository.count_recent_attempts() >= settings.global_daily_attempt_limit:
        _log.warning("global_attempt_limit_reached", limit=settings.global_daily_attempt_limit)
        raise LimitReachedError(GLOBAL_LIMIT_MESSAGE, datetime.now(UTC) + GLOBAL_RETRY_AFTER)
    try:
        attempt_id = await repository.create_attempt(new_attempt, settings.daily_attempt_limit)
    except RoundMomentTakenError:
        # A concurrent request won the race past _check_round; the database decided.
        raise _refuse(status.HTTP_409_CONFLICT, "scenario already answered in this round") from None
    if attempt_id is None:
        resets_at = await repository.attempt_limit_resets_at(user.id)
        raise LimitReachedError("daily attempt limit reached", resets_at)
    _log.info("attempt_admitted", attempt_id=str(attempt_id), scenario_id=str(scenario.id))
    user_text = UserText(question=question, answer=body.answer, profile=profile)
    return AdmittedAttempt(
        user_id=user.id, attempt_id=attempt_id, scenario=scenario, user_text=user_text
    )


@router.get("/healthz")
async def healthz() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/v1/config")
async def coach_config(services: ServicesDep) -> CoachConfig:
    settings = services.settings
    return CoachConfig(
        grader_model=settings.grader_model,
        coach_model=settings.coach_model,
        voice_enabled=services.transcriber is not None,
        daily_attempt_limit=settings.daily_attempt_limit,
        max_answer_chars=settings.max_answer_chars,
        min_answer_words=MIN_ANSWER_WORDS,
        estimated_cost_usd_per_attempt=estimated_attempt_cost(settings),
    )


@router.post("/v1/attempts", response_class=EventSourceResponse)
async def create_attempt(
    attempt: Annotated[AdmittedAttempt, Depends(admit_attempt)], services: ServicesDep
) -> AsyncIterable[ServerSentEvent]:
    """Grading runs on in the server if the client goes; GET .../events picks it up again."""
    events = services.grading.start(
        attempt,
        stream_evaluation(
            services.graph, services.graph_deps, attempt, services.settings.langfuse_enabled
        ),
    )
    async for event in events:
        yield event


async def _replay_source(
    attempt_id: UUID, user: CurrentUser, services: ServicesDep
) -> AsyncIterable[ServerSentEvent] | str:
    """The live job's events, else the stored status; 404 before the stream starts."""
    events = services.grading.follow(user.id, attempt_id)
    if events is not None:
        return events
    # Read as the user, so another user's attempt is not found.
    stored = await services.repository.attempt_status(user.id, attempt_id)
    if stored is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="attempt not found")
    return stored


@router.get("/v1/attempts/{attempt_id}/events", response_class=EventSourceResponse)
async def attempt_events(
    source: Annotated[AsyncIterable[ServerSentEvent] | str, Depends(_replay_source)],
) -> AsyncIterable[ServerSentEvent]:
    """Replays a running or recently finished evaluation. Without one on this server, a single
    done event carries the stored status (pending: still running elsewhere or about to expire)."""
    if isinstance(source, str):
        yield ServerSentEvent(event="done", data={"status": source})
        return
    async for event in source:
        yield event
