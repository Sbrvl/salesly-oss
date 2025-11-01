from collections import deque
from collections.abc import AsyncIterator, Callable
from uuid import UUID, uuid4

import httpx
import pytest
from pydantic import SecretStr

from coach.api import Services
from coach.auth import TokenVerifier
from coach.config import Settings
from coach.domain import Level, Rubric, Scenario
from coach.grading import CriterionGrade, FollowUpSet, GradeReport, RedFlagFinding
from coach.graph import GraphDeps, build_graph
from coach.main import create_app
from coach.stt import Transcriber
from tests.fakes import FakeRepository, HashingEmbedder, ScriptedModels
from tests.tokens import ISSUER, TokenFactory

ANSWER = (
    "I hear you, budget matters and I understand your concern about the price. "
    "Can I ask what you are comparing us against? Teams like yours usually save about "
    "ten hours a week, which pays for the licence within two months."
)
SUMMARY = "Strong start: you acknowledged the concern. Next, quantify the savings for them."


@pytest.fixture
def settings() -> Settings:
    return Settings(
        _env_file=None,
        database_url=SecretStr("postgresql://salesly_coach@127.0.0.1:54322/postgres"),
        supabase_url="http://127.0.0.1:54321",
        llm_api_key=SecretStr("test-key"),
        daily_attempt_limit=2,
    )


@pytest.fixture
def scenario() -> Scenario:
    return Scenario(
        id=uuid4(),
        slug="price-too-high",
        kind="sales",
        title="Your price is too high",
        topic="pricing",
        skill="objection handling",
        difficulty=2,
        situation="A mid-market prospect says your quote is 30% above a competitor.",
        prompt="Honestly, your price is just too high for us.",
        rubric=Rubric.model_validate(
            {
                "criteria": [
                    {
                        "id": "acknowledge",
                        "label": "Acknowledge",
                        "description": "Acknowledges the concern without arguing.",
                        "weight": 1,
                    },
                    {
                        "id": "discover",
                        "label": "Discover",
                        "description": "Asks what the price is being compared with.",
                        "weight": 2,
                    },
                    {
                        "id": "value",
                        "label": "Quantify value",
                        "description": "Ties the price to a concrete outcome.",
                        "weight": 2,
                    },
                ],
                "red_flags": [{"id": "discount_first", "label": "Offers a discount immediately"}],
            }
        ),
        reference_answer="That's fair to raise. What are you comparing us with?",
        rubric_version=1,
    )


def grade(criterion_id: str, level: Level, *quotes: str) -> CriterionGrade:
    return CriterionGrade(
        criterion_id=criterion_id, level=level, quotes=list(quotes), rationale=f"{criterion_id}."
    )


def report(*grades: CriterionGrade, red_flags: list[RedFlagFinding] | None = None) -> GradeReport:
    return GradeReport(criteria=list(grades), red_flags=red_flags or [])


HONEST_REPORT = report(
    grade("acknowledge", Level.SOLID, "I understand your concern about the price"),
    grade("discover", Level.STRONG, "Can I ask what you are comparing us against?"),
    grade("value", Level.SOLID, "usually save about ten hours a week"),
)


type ModelsFactory = Callable[..., ScriptedModels]


@pytest.fixture
def make_models() -> ModelsFactory:
    def factory(*reports: GradeReport, failure: Exception | None = None) -> ScriptedModels:
        return ScriptedModels(
            grade_reports=deque(reports or [HONEST_REPORT]),
            follow_ups=FollowUpSet(
                questions=["What would ten hours a week be worth to you?", " ", "Who else decides?"]
            ),
            summary=SUMMARY,
            failure=failure,
        )

    return factory


@pytest.fixture
def user_id() -> UUID:
    return uuid4()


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
def transcriber() -> Transcriber | None:
    """Voice disabled unless a test module overrides this fixture."""
    return None


@pytest.fixture
async def client(
    settings: Settings,
    repository: FakeRepository,
    models: ScriptedModels,
    tokens: TokenFactory,
    transcriber: Transcriber | None,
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
        transcriber=transcriber,
    )
    transport = httpx.ASGITransport(app=create_app(settings, services))
    async with httpx.AsyncClient(transport=transport, base_url="http://coach") as http:
        yield http
