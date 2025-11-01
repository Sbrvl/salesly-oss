"""Backfill scenario embeddings. Idempotent: only scenarios without one, unless --refresh.

Run with: python -m coach.embed_scenarios [--refresh] [--batch-size 32]
"""

import argparse
import asyncio
from collections.abc import Sequence
from itertools import batched
from typing import Protocol
from uuid import UUID

import structlog

from coach.config import StoreSettings, load
from coach.db import PostgresRepository, open_pool
from coach.domain import Scenario
from coach.embeddings import Embedder, FastEmbedder, Vector, scenario_document
from coach.logs import configure_logging

DEFAULT_BATCH_SIZE = 32

_log = structlog.get_logger()


class ScenarioEmbeddingStore(Protocol):
    async def scenarios_to_embed(self, refresh: bool) -> list[Scenario]: ...

    async def store_scenario_embeddings(
        self, embeddings: Sequence[tuple[UUID, Vector]]
    ) -> None: ...


async def backfill(
    store: ScenarioEmbeddingStore, embedder: Embedder, *, batch_size: int, refresh: bool
) -> int:
    """Embed and store scenarios batch by batch; returns how many were embedded."""
    scenarios = await store.scenarios_to_embed(refresh)
    for batch in batched(scenarios, batch_size, strict=False):
        vectors = await embedder.embed([scenario_document(scenario) for scenario in batch])
        await store.store_scenario_embeddings(
            list(zip((scenario.id for scenario in batch), vectors, strict=True))
        )
        _log.info("scenario_batch_embedded", count=len(batch))
    return len(scenarios)


def _arguments(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="python -m coach.embed_scenarios")
    parser.add_argument("--refresh", action="store_true", help="re-embed every scenario")
    parser.add_argument("--batch-size", type=int, default=DEFAULT_BATCH_SIZE)
    return parser.parse_args(argv)


async def run(argv: Sequence[str] | None = None) -> None:
    arguments = _arguments(argv)
    configure_logging()
    settings = load(StoreSettings)
    embedder = await FastEmbedder.load(settings.embedding_model, settings.embedding_cache_dir)
    async with open_pool(settings.database_url.get_secret_value(), max_size=1) as pool:
        embedded = await backfill(
            PostgresRepository(pool),
            embedder,
            batch_size=arguments.batch_size,
            refresh=arguments.refresh,
        )
    _log.info("scenario_embeddings_done", embedded=embedded)


if __name__ == "__main__":
    asyncio.run(run())
