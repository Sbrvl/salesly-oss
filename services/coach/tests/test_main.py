from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest

from coach.config import Settings
from coach.main import production_services


async def test_the_service_starts_without_the_embedding_model(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Only the scenario backfill embeds, so a missing or corrupt model cannot stop the service."""

    def no_model(*_: object, **__: object) -> None:
        raise OSError("model files missing")

    @asynccontextmanager
    async def fake_pool(*_: object, **__: object) -> AsyncIterator[object]:
        yield object()

    monkeypatch.setattr("coach.embeddings.TextEmbedding", no_model)
    monkeypatch.setattr("coach.main.open_pool", fake_pool)
    async with production_services(settings) as services:
        assert services.graph_deps.grader_model == settings.grader_model
