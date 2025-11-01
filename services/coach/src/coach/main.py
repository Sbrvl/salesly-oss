"""Application factory. Run with: uvicorn --factory coach.main:app_from_env"""

import math
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import UTC, datetime

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from langfuse import Langfuse
from psycopg_pool import AsyncConnectionPool

from coach.api import LimitReachedError, Services, router
from coach.auth import TokenVerifier
from coach.config import Settings, load_settings
from coach.db import PostgresRepository
from coach.graph import GraphDeps, build_graph
from coach.llm import OpenRouterModels
from coach.logs import RequestIdMiddleware, configure_logging

POOL_OPEN_TIMEOUT_SECONDS = 10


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
    pool = AsyncConnectionPool(
        settings.database_url.get_secret_value(),
        open=False,
        min_size=1,
        max_size=10,
        # prepare_threshold None keeps the pool usable behind a transaction-mode pooler.
        kwargs={"autocommit": True, "prepare_threshold": None},
    )
    await pool.open(wait=True, timeout=POOL_OPEN_TIMEOUT_SECONDS)
    langfuse = _langfuse(settings)
    repository = PostgresRepository(pool)
    deps = GraphDeps(
        models=OpenRouterModels(settings), repository=repository, grader_model=settings.grader_model
    )
    try:
        yield Services(
            settings=settings,
            repository=repository,
            verifier=TokenVerifier.from_settings(settings),
            graph=build_graph(),
            graph_deps=deps,
        )
    finally:
        if langfuse is not None:
            langfuse.shutdown()
        await pool.close()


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
    app.exception_handler(LimitReachedError)(_limit_reached)
    app.include_router(router)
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
