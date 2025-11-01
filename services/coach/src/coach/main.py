"""Application factory. Run with: uvicorn --factory coach.main:app_from_env"""

from collections.abc import AsyncIterator
from contextlib import AsyncExitStack, asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langfuse import Langfuse

from coach.api import Services, router
from coach.auth import TokenVerifier
from coach.config import Settings, load_settings
from coach.db import PostgresRepository, open_pool
from coach.embeddings import FastEmbedder
from coach.graph import GraphDeps, build_graph
from coach.llm import OpenRouterModels
from coach.logs import RequestIdMiddleware, configure_logging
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
    embedder = await FastEmbedder.load(settings.embedding_model, settings.embedding_cache_dir)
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
            repository = PostgresRepository(pool)
            deps = GraphDeps(
                models=OpenRouterModels(settings),
                repository=repository,
                embedder=embedder,
                grader_model=settings.grader_model,
            )
            yield Services(
                settings=settings,
                repository=repository,
                verifier=TokenVerifier.from_settings(settings),
                graph=build_graph(),
                graph_deps=deps,
                transcriber=transcriber,
            )
    finally:
        if langfuse is not None:
            langfuse.shutdown()


def create_app(settings: Settings, services: Services | None = None) -> FastAPI:
    """Pass services to run against fakes; otherwise production services are built at startup."""

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        async with production_services(settings) as built:
            app.state.services = built
            yield

    app = FastAPI(title="Salesly coach", version="0.1.0", lifespan=None if services else lifespan)
    app.state.services = services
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
