from collections.abc import Sequence
from uuid import UUID

from coach.domain import Scenario
from coach.embed_scenarios import backfill
from coach.embeddings import Vector, scenario_document, vector_literal
from tests.fakes import HashingEmbedder


class MemoryStore:
    """Scenarios with optional embeddings, as the backfill sees them."""

    def __init__(self, scenarios: list[Scenario]) -> None:
        self.scenarios = scenarios
        self.embeddings: dict[UUID, Vector] = {}
        self.batches: list[int] = []

    async def scenarios_to_embed(self, refresh: bool) -> list[Scenario]:
        return [s for s in self.scenarios if refresh or s.id not in self.embeddings]

    async def store_scenario_embeddings(self, embeddings: Sequence[tuple[UUID, Vector]]) -> None:
        self.batches.append(len(embeddings))
        self.embeddings.update(embeddings)


def copies(scenario: Scenario, count: int) -> list[Scenario]:
    return [scenario.model_copy(update={"id": UUID(int=n), "slug": f"s-{n}"}) for n in range(count)]


def test_vector_literal_is_pgvector_text_format() -> None:
    assert vector_literal([0.25, -1.0, 3e-05]) == "[0.25,-1.0,3e-05]"


def test_scenario_document_has_the_situation_but_never_the_reference(scenario: Scenario) -> None:
    document = scenario_document(scenario)
    for part in (scenario.title, scenario.situation, scenario.prompt):
        assert part in document
    assert scenario.reference_answer is not None
    assert scenario.reference_answer not in document


async def test_backfill_embeds_in_batches_and_is_idempotent(scenario: Scenario) -> None:
    store = MemoryStore(copies(scenario, 5))
    embedder = HashingEmbedder()

    assert await backfill(store, embedder, batch_size=2, refresh=False) == 5
    assert store.batches == [2, 2, 1]
    assert await backfill(store, embedder, batch_size=2, refresh=False) == 0
    assert len(embedder.calls) == 3


async def test_backfill_refresh_re_embeds_everything(scenario: Scenario) -> None:
    store = MemoryStore(copies(scenario, 3))
    await backfill(store, HashingEmbedder(), batch_size=10, refresh=False)
    assert await backfill(store, HashingEmbedder(), batch_size=10, refresh=True) == 3
