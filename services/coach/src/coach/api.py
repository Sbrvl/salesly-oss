"""HTTP surface: health, public configuration, and the streamed attempt evaluation."""

from collections.abc import AsyncIterable
from dataclasses import dataclass
from decimal import Decimal
from typing import Annotated, Literal, Self
from uuid import UUID

import anyio
import structlog
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from fastapi.sse import EventSourceResponse, ServerSentEvent
from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from coach.auth import AuthenticatedUser, InvalidTokenError, KeySetUnavailableError, TokenVerifier
from coach.config import Settings
from coach.db import AttemptRepository
from coach.domain import NewAttempt
from coach.graph import EvaluationGraph, GraphDeps
from coach.llm import estimated_attempt_cost
from coach.prompts import UserText
from coach.runner import AdmittedAttempt, stream_evaluation
from coach.speech import DeliveryMetrics
from coach.stt import Transcriber

DB_MAX_ANSWER_CHARS = 6000
MAX_PROMPT_CHARS = 2000

_log = structlog.get_logger()
router = APIRouter()


@dataclass(frozen=True, slots=True)
class Services:
    settings: Settings
    repository: AttemptRepository
    verifier: TokenVerifier
    graph: EvaluationGraph
    graph_deps: GraphDeps
    transcriber: Transcriber | None = None


class AttemptRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    scenario_id: UUID
    mode: Literal["text", "voice"]
    answer: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=DB_MAX_ANSWER_CHARS)
    ]
    prompt: (
        Annotated[
            str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_PROMPT_CHARS)
        ]
        | None
    ) = None
    parent_attempt_id: UUID | None = None
    # Delivery metrics from /v1/transcriptions; stored with a voice attempt, never scored.
    speech: DeliveryMetrics | None = None

    @model_validator(mode="after")
    def _speech_matches_mode(self) -> Self:
        if (self.mode == "voice") != (self.speech is not None):
            raise ValueError("speech is required for voice answers and not allowed for text")
        return self


class CoachConfig(BaseModel):
    grader_model: str
    coach_model: str
    voice_enabled: bool
    daily_attempt_limit: int
    max_answer_chars: int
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


async def admit_attempt(
    body: AttemptRequest, user: CurrentUser, services: ServicesDep
) -> AdmittedAttempt:
    """Every check that can refuse an attempt runs here, before the stream and any model call."""
    settings, repository = services.settings, services.repository
    if len(body.answer) > settings.max_answer_chars:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"answer is longer than {settings.max_answer_chars} characters",
        )
    scenario = await repository.load_scenario(body.scenario_id)
    if scenario is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="unknown scenario")
    parent = body.parent_attempt_id
    if parent is not None and not await repository.is_valid_parent(user.id, parent, scenario.id):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            detail="parent attempt is not yours or belongs to another scenario",
        )
    question = body.prompt or scenario.prompt
    new_attempt = NewAttempt(
        user_id=user.id,
        scenario_id=scenario.id,
        parent_attempt_id=parent,
        mode=body.mode,
        prompt=question,
        answer=body.answer,
        speech=body.speech,
    )
    profile = await repository.load_profile(user.id)
    attempt_id = await repository.create_attempt(new_attempt, settings.daily_attempt_limit)
    if attempt_id is None:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail="daily attempt limit reached")
    _log.info("attempt_admitted", attempt_id=str(attempt_id), scenario_id=str(scenario.id))
    user_text = UserText(question=question, answer=body.answer, profile=profile)
    return AdmittedAttempt(
        attempt_id=attempt_id, user_id=user.id, scenario=scenario, user_text=user_text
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
        estimated_cost_usd_per_attempt=estimated_attempt_cost(settings),
    )


@router.post("/v1/attempts", response_class=EventSourceResponse)
async def create_attempt(
    attempt: Annotated[AdmittedAttempt, Depends(admit_attempt)], services: ServicesDep
) -> AsyncIterable[ServerSentEvent]:
    events = stream_evaluation(
        services.graph, services.graph_deps, attempt, services.settings.langfuse_enabled
    )
    async for event in events:
        yield event
