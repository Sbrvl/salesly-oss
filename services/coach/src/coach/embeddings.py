"""Local sentence embeddings (fastembed, ONNX on CPU). No API key, no network after download."""

from collections.abc import Sequence
from typing import Protocol

import anyio
from fastembed import TextEmbedding

from coach.domain import Scenario

type Vector = list[float]

EMBEDDING_DIMENSIONS = 384


class Embedder(Protocol):
    async def embed(self, texts: Sequence[str]) -> list[Vector]: ...


class FastEmbedder:
    """Loaded once at startup; inference runs in a worker thread so it never blocks the loop."""

    def __init__(self, model: TextEmbedding) -> None:
        self._model = model

    @classmethod
    async def load(cls, model_name: str, cache_dir: str | None) -> "FastEmbedder":
        model = await anyio.to_thread.run_sync(
            lambda: TextEmbedding(model_name=model_name, cache_dir=cache_dir)
        )
        return cls(model)

    def embed_sync(self, texts: Sequence[str]) -> list[Vector]:
        return [[float(x) for x in vector] for vector in self._model.embed(list(texts))]

    async def embed(self, texts: Sequence[str]) -> list[Vector]:
        return await anyio.to_thread.run_sync(self.embed_sync, texts)


def vector_literal(vector: Vector) -> str:
    """pgvector's text format, so no driver extension is needed."""
    return "[" + ",".join(repr(x) for x in vector) + "]"


def scenario_document(scenario: Scenario) -> str:
    """What a scenario embedding represents: the situation, the prompt and a strong answer."""
    return (
        f"{scenario.title}. {scenario.situation}\n"
        f"{scenario.prompt}\n"
        f"{scenario.reference_answer or ''}"
    ).strip()
