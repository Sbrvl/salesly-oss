import json
from collections.abc import AsyncIterator
from typing import Any
from uuid import UUID, uuid4

import httpx
import pytest

from coach.api import Services
from coach.auth import TokenVerifier
from coach.config import Settings
from coach.domain import Scenario
from coach.graph import GraphDeps, build_graph
from coach.llm import ModelOutputError
from coach.main import create_app
from tests.conftest import ANSWER, ModelsFactory
from tests.fakes import FakeRepository, HashingEmbedder, ScriptedModels, text_attempt
from tests.tokens import ISSUER, TokenFactory


@pytest.fixture
def tokens() -> TokenFactory:
    return TokenFactory()


@pytest.fixture
def repository(scenario: Scenario) -> FakeRepository:
    return FakeRepository(scenarios={scenario.id: scenario})


@pytest.fixture
def models(make_models: ModelsFactory) -> ScriptedModels:
    return make_models()


@pytest.fixture
async def client(
    settings: Settings, repository: FakeRepository, models: ScriptedModels, tokens: TokenFactory
) -> AsyncIterator[httpx.AsyncClient]:
    services = Services(
        settings=settings,
        repository=repository,
        verifier=TokenVerifier(issuer=ISSUER, audience="authenticated", key_set=tokens.key_set),
        graph=build_graph(),
        graph_deps=GraphDeps(
            models=models,
            repository=repository,
            embedder=HashingEmbedder(),
            grader_model="grader/model",
        ),
    )
    transport = httpx.ASGITransport(app=create_app(settings, services))
    async with httpx.AsyncClient(transport=transport, base_url="http://coach") as http:
        yield http


def auth(tokens: TokenFactory, user_id: UUID) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens.issue(user_id)}"}


def body(scenario: Scenario, **overrides: Any) -> dict[str, Any]:
    return {"scenario_id": str(scenario.id), "mode": "text", "answer": ANSWER, **overrides}


def parse_sse(text: str) -> list[tuple[str, Any]]:
    events = []
    for block in text.strip().split("\n\n"):
        fields = dict(
            line.split(": ", 1) for line in block.splitlines() if not line.startswith(":")
        )
        if fields:
            events.append((fields["event"], json.loads(fields["data"])))
    return events


async def test_healthz(client: httpx.AsyncClient) -> None:
    response = await client.get("/healthz")
    assert response.json() == {"status": "ok"}


async def test_config_is_public_and_estimates_cost(client: httpx.AsyncClient) -> None:
    config = (await client.get("/v1/config")).json()
    assert config == {
        "grader_model": "openai/gpt-6.1-terra",
        "coach_model": "anthropic/claude-haiku-5.5",
        "voice_enabled": False,
        "daily_attempt_limit": 2,
        "max_answer_chars": 6000,
        "estimated_cost_usd_per_attempt": "0.0095",
    }


async def test_attempt_streams_events_in_order(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, scenario: Scenario
) -> None:
    response = await client.post("/v1/attempts", json=body(scenario), headers=auth(tokens, user_id))
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/event-stream")
    names = [name for name, _ in parse_sse(response.text)]
    assert names[0] == "attempt"
    assert names[-2:] == ["evaluation", "done"]
    order = ["stage", "criterion", "score", "follow_ups", "summary_delta", "evaluation"]
    assert all(name in names for name in order)
    assert names.index("criterion") < names.index("score") < names.index("evaluation")


async def test_model_failure_streams_an_error_and_fails_the_attempt(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    models: ScriptedModels,
    repository: FakeRepository,
) -> None:
    models.failure = ModelOutputError("no valid output")
    response = await client.post("/v1/attempts", json=body(scenario), headers=auth(tokens, user_id))
    events = parse_sse(response.text)
    assert [name for name, _ in events][-2:] == ["error", "done"]
    assert "score" not in [name for name, _ in events]
    assert [stored.status for stored in repository.attempts.values()] == ["failed"]


@pytest.mark.parametrize(
    "headers",
    [{}, {"Authorization": "Basic abc"}, {"Authorization": "Bearer not-a-token"}],
)
async def test_rejects_missing_or_invalid_tokens(
    client: httpx.AsyncClient, scenario: Scenario, headers: dict[str, str]
) -> None:
    response = await client.post("/v1/attempts", json=body(scenario), headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"


async def test_unknown_scenario_is_404(
    client: httpx.AsyncClient, tokens: TokenFactory, user_id: UUID, scenario: Scenario
) -> None:
    response = await client.post(
        "/v1/attempts", json=body(scenario, scenario_id=str(uuid4())), headers=auth(tokens, user_id)
    )
    assert response.status_code == 404


async def test_parent_attempt_must_be_the_users_own_on_the_same_scenario(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
) -> None:
    others = await repository.create_attempt(text_attempt(uuid4(), scenario.id), daily_limit=5)
    own = await repository.create_attempt(text_attempt(user_id, scenario.id), daily_limit=5)
    headers = auth(tokens, user_id)

    forbidden = body(scenario, parent_attempt_id=str(others))
    assert (await client.post("/v1/attempts", json=forbidden, headers=headers)).status_code == 403
    retry = body(scenario, parent_attempt_id=str(own), prompt="What are you comparing us to?")
    assert (await client.post("/v1/attempts", json=retry, headers=headers)).status_code == 200

    elsewhere = await repository.create_attempt(text_attempt(user_id, uuid4()), daily_limit=5)
    other_scenario = body(scenario, parent_attempt_id=str(elsewhere))
    response = await client.post("/v1/attempts", json=other_scenario, headers=headers)
    assert response.status_code == 403


@pytest.mark.parametrize(
    "overrides",
    [
        pytest.param({"mode": "voice"}, id="voice-not-yet"),
        pytest.param({"answer": "   "}, id="blank-answer"),
        pytest.param({"answer": "x" * 6001}, id="answer-too-long"),
        pytest.param({"scenario_id": "not-a-uuid"}, id="bad-scenario-id"),
        pytest.param({"speech": {}}, id="unknown-field"),
    ],
)
async def test_invalid_bodies_are_422(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    overrides: dict[str, Any],
) -> None:
    response = await client.post(
        "/v1/attempts", json=body(scenario, **overrides), headers=auth(tokens, user_id)
    )
    assert response.status_code == 422


async def test_daily_limit_is_429_before_any_model_call(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    models: ScriptedModels,
    repository: FakeRepository,
) -> None:
    for _ in range(2):  # the settings fixture allows two a day
        await repository.create_attempt(text_attempt(user_id, scenario.id), daily_limit=2)
    response = await client.post("/v1/attempts", json=body(scenario), headers=auth(tokens, user_id))
    assert response.status_code == 429
    assert models.calls == []
