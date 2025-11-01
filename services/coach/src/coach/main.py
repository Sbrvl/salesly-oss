"""Application factory. Run with: uvicorn --factory coach.main:app_from_env"""

import math
from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langfuse import Langfuse

from coach.api import LimitReachedError, Services, router
from coach.auth import TokenVerifier
from coach.config import Settings, evaluation_worst_case_seconds, load_settings
from coach.db import PostgresRepository, open_pool
from coach.graph import GraphDeps, build_graph
from coach.llm import OpenRouterModels
from coach.logs import RequestIdMiddleware, configure_logging
from coach.runner import GradingJobs
from coach.stt import OpenAICompatibleTranscriber, Transcriber, transcription_client
from coach.transcriptions import router as transcriptions_router


def _langfuse(settings: Settings) -> Langfuse | None:
    if settings.langfuse_public_key is None or settings.langfuse_secret_key is None:
        return None
    return Langfuse(
        public_key=settings.langfuse_public_key,
        secret_key=settings.langfuse_secret_key.get_secret_value(),
        host=str(settings.langfuse_host) if settings.langfuse_host else None,
    )


@asynccontextmanager
async def production_services(settings: Settings) -> AsyncIterator[Services]:
    langfuse = _langfuse(settings)
    try:
        async with AsyncExitStack() as stack:
            pool = await stack.enter_async_context(
                open_pool(settings.database_url.get_secret_value(), max_size=10)
            )
            transcriber: Transcriber | None = None
            if settings.stt_api_key is not None:
                client = await stack.enter_async_context(
                    transcription_client(str(settings.stt_base_url), settings.stt_api_key)
                )
                transcriber = OpenAICompatibleTranscriber(client, settings.stt_model)
            repository = PostgresRepository(pool, settings.effective_pending_timeout_seconds)
            deps = GraphDeps(
                models=OpenRouterModels(settings),
                repository=repository,
                grader_model=settings.grader_model,
            )
            grading = GradingJobs(evaluation_worst_case_seconds(settings))
            try:
                yield Services(
                    settings=settings,
                    repository=repository,
                    verifier=TokenVerifier.from_settings(settings),
                    graph=build_graph(),
                    graph_deps=deps,
                    grading=grading,
                    transcriber=transcriber,
                )
            finally:
                # While the pool is still open: each running evaluation fails its attempt.
                await grading.shutdown()
    finally:
        if langfuse is not None:
            langfuse.shutdown()


async def _invalid_request(_: Request, error: RequestValidationError) -> JSONResponse:
    """Errors without the offending input: it can be NaN or Infinity, which JSON cannot carry
    back (the default handler then fails with a 500), and it can hold the user's answer."""
    errors = [
        {key: value for key, value in issue.items() if key not in {"input", "ctx"}}
        for issue in error.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": jsonable_encoder(errors)},
    )


async def _limit_reached(_: Request, error: LimitReachedError) -> JSONResponse:
    seconds = math.ceil((error.resets_at - datetime.now(UTC)).total_seconds())
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": error.detail, "resets_at": error.resets_at.isoformat()},
        headers={"Retry-After": str(max(seconds, 1))},
    )


def create_app(settings: Settings, services: Services | None = None) -> FastAPI:
    """Pass services to run against fakes; otherwise production services are built at startup."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        async with production_services(settings) as built:
            app.state.services = built
            yield

    app = FastAPI(title="Salesly coach", version="0.1.0", lifespan=None if services else lifespan)
    app.state.services = services
    app.exception_handler(RequestValidationError)(_invalid_request)
    app.exception_handler(LimitReachedError)(_limit_reached)
    app.include_router(router)
    app.include_router(transcriptions_router)
    if settings.allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.allowed_origins,
            allow_methods=["GET", "POST"],
            allow_headers=["Authorization", "Content-Type", "X-Request-ID"],
        )
    app.add_middleware(RequestIdMiddleware)
    return app


def app_from_env() -> FastAPI:
    configure_logging()
    return create_app(load_settings())
