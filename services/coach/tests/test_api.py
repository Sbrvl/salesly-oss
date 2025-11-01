import json
import unicodedata
from collections.abc import AsyncIterator
from typing import Any
from uuid import UUID, uuid4

import httpx
import pytest

from coach.api import GLOBAL_LIMIT_MESSAGE, Services
from coach.auth import TokenVerifier
from coach.config import Settings
from coach.domain import Evaluation, Scenario
from coach.graph import GraphDeps, build_graph
from coach.llm import ModelOutputError
from coach.main import create_app
from tests.conftest import ANSWER, ModelsFactory
from tests.fakes import FakeRepository, ScriptedModels, text_attempt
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
        graph_deps=GraphDeps(models=models, repository=repository, grader_model="grader/model"),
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


async def evaluated(repository: FakeRepository, user_id: UUID, scenario: Scenario) -> UUID:
    """An attempt of the user's, already evaluated with two follow-up questions."""
    attempt_id = await repository.create_attempt(text_attempt(user_id, scenario.id), daily_limit=9)
    assert attempt_id is not None
    repository.evaluations[attempt_id] = Evaluation.model_validate(
        {
            "attempt_id": attempt_id,
            "score": 50,
            "criteria": [],
            "red_flags": [],
            "follow_ups": ["What are you comparing us to?", "Who else decides?"],
            "summary": "",
            "model": "m",
            "prompt_version": "v1",
            "rubric_version": 1,
            "input_tokens": 0,
            "output_tokens": 0,
            "cost_usd": 0,
            "latency_ms": 0,
            "trace_id": None,
        }
    )
    return attempt_id


async def test_parent_attempt_must_be_the_users_and_for_the_same_scenario(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
) -> None:
    others = await evaluated(repository, uuid4(), scenario)
    other_scenario = scenario.model_copy(update={"id": uuid4()})
    repository.scenarios[other_scenario.id] = other_scenario
    own = await evaluated(repository, user_id, scenario)
    headers = auth(tokens, user_id)

    not_yours = body(scenario, parent_attempt_id=str(others))
    other_chain = body(other_scenario, parent_attempt_id=str(own))
    for forbidden in (not_yours, other_chain):
        response = await client.post("/v1/attempts", json=forbidden, headers=headers)
        assert response.status_code == 403
    retry = body(scenario, parent_attempt_id=str(own), prompt="What are you comparing us to?")
    assert (await client.post("/v1/attempts", json=retry, headers=headers)).status_code == 200


@pytest.mark.parametrize(
    ("with_parent", "prompt", "detail"),
    [
        (False, "What are you comparing us to?", "prompt is only accepted with parent_attempt_id"),
        (True, "An easier question?", "prompt must be one of the parent attempt's follow-up"),
    ],
)
async def test_prompt_must_be_a_follow_up_of_the_parent(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
    with_parent: bool,
    prompt: str,
    detail: str,
) -> None:
    parent = await evaluated(repository, user_id, scenario)
    overrides = {"prompt": prompt} | ({"parent_attempt_id": str(parent)} if with_parent else {})
    response = await client.post(
        "/v1/attempts", json=body(scenario, **overrides), headers=auth(tokens, user_id)
    )
    assert response.status_code == 422
    assert response.json()["detail"].startswith(detail)


async def test_answer_is_stored_nfc_normalised(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
) -> None:
    answer = "The caf\N{LATIN SMALL LETTER E WITH ACUTE} team saves ten hours a week."
    decomposed = unicodedata.normalize("NFD", answer)
    response = await client.post(
        "/v1/attempts", json=body(scenario, answer=decomposed), headers=auth(tokens, user_id)
    )
    assert response.status_code == 200
    assert [stored.attempt.answer for stored in repository.attempts.values()] == [answer]


async def test_answer_is_stored_exactly_as_typed_so_offsets_index_it(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    repository: FakeRepository,
) -> None:
    answer = "  \N{WAVING HAND SIGN} I understand your concern about the price.\n"
    response = await client.post(
        "/v1/attempts", json=body(scenario, answer=answer), headers=auth(tokens, user_id)
    )
    assert response.status_code == 200
    assert [stored.attempt.answer for stored in repository.attempts.values()] == [answer]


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
    assert response.json()["resets_at"] == repository.limit_resets_at.isoformat()
    assert int(response.headers["Retry-After"]) > 0
    assert models.calls == []


async def test_global_budget_is_a_distinct_429_before_any_model_call(
    client: httpx.AsyncClient,
    tokens: TokenFactory,
    user_id: UUID,
    scenario: Scenario,
    models: ScriptedModels,
    repository: FakeRepository,
) -> None:
    for _ in range(3):  # the settings fixture allows three a day across all users
        await repository.create_attempt(text_attempt(uuid4(), scenario.id), daily_limit=1)
    response = await client.post("/v1/attempts", json=body(scenario), headers=auth(tokens, user_id))
    assert response.status_code == 429
    assert response.json()["detail"] == GLOBAL_LIMIT_MESSAGE
    assert int(response.headers["Retry-After"]) == 3600
    assert models.calls == []
    assert len(repository.attempts) == 3
