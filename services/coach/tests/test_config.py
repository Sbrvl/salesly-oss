from decimal import Decimal
from pathlib import Path

import pytest

from coach.config import MODEL_CALL_TRIES, ConfigurationError, Settings, load_settings
from coach.db import DEFAULT_PENDING_TIMEOUT_SECONDS
from coach.llm import MAX_RETRIES, estimated_attempt_cost

REQUIRED = {
    "DATABASE_URL": "postgresql://salesly_coach:not-a-real-password@db/postgres",
    "SUPABASE_URL": "https://project.supabase.co",
    "LLM_API_KEY": "placeholder-key-value",
}


@pytest.fixture
def env(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    monkeypatch.chdir("/")  # no .env file is picked up
    for name, value in REQUIRED.items():
        monkeypatch.setenv(name, value)
    return monkeypatch


def test_loads_defaults_and_derives_issuer(env: pytest.MonkeyPatch) -> None:
    settings = load_settings()
    assert settings.supabase_issuer == "https://project.supabase.co/auth/v1"
    assert settings.daily_attempt_limit == 30
    assert not settings.langfuse_enabled


def test_issuer_override_keeps_the_key_set_on_the_supabase_url(env: pytest.MonkeyPatch) -> None:
    env.setenv("SUPABASE_URL", "http://host.docker.internal:54321")
    env.setenv("SUPABASE_JWT_ISSUER", "http://127.0.0.1:54321/auth/v1")
    settings = load_settings()
    assert settings.supabase_issuer == "http://127.0.0.1:54321/auth/v1"
    assert settings.supabase_auth_url == "http://host.docker.internal:54321/auth/v1"


def test_empty_values_count_as_unset(env: pytest.MonkeyPatch) -> None:
    for name in (
        "SUPABASE_JWT_SECRET",
        "LANGFUSE_PUBLIC_KEY",
        "LANGFUSE_SECRET_KEY",
        "LANGFUSE_HOST",
    ):
        env.setenv(name, "")
    settings = load_settings()
    assert settings.supabase_jwt_secret is None
    assert not settings.langfuse_enabled


def test_missing_variable_fails_by_name_without_echoing_values(env: pytest.MonkeyPatch) -> None:
    env.delenv("LLM_API_KEY")
    env.setenv("DAILY_ATTEMPT_LIMIT", "0")
    with pytest.raises(ConfigurationError) as raised:
        load_settings()
    message = str(raised.value)
    assert "LLM_API_KEY" in message
    assert "DAILY_ATTEMPT_LIMIT" in message
    assert "not-a-real-password" not in message


def test_price_table_merges_env_overrides_with_defaults(env: pytest.MonkeyPatch) -> None:
    env.setenv("GRADER_MODEL", "acme/grader-1")
    env.setenv(
        "MODEL_PRICES", '{"acme/grader-1": {"input_per_million": 2, "output_per_million": 8}}'
    )
    settings = load_settings()
    assert settings.model_prices["acme/grader-1"].output_per_million == Decimal(8)
    assert "anthropic/claude-haiku-5.5" in settings.model_prices


def test_model_without_price_is_rejected(env: pytest.MonkeyPatch) -> None:
    env.setenv("COACH_MODEL", "acme/unpriced")
    with pytest.raises(ConfigurationError, match="MODEL_PRICES has no entry for acme/unpriced"):
        load_settings()


def test_langfuse_keys_come_in_pairs(env: pytest.MonkeyPatch) -> None:
    env.setenv("LANGFUSE_PUBLIC_KEY", "pk-lf-placeholder")
    with pytest.raises(ConfigurationError, match="LANGFUSE_SECRET_KEY"):
        load_settings()


def test_allowed_origins_is_a_comma_separated_list(env: pytest.MonkeyPatch) -> None:
    env.setenv("ALLOWED_ORIGINS", "http://localhost:3000, https://salesly.example")
    assert load_settings().allowed_origins == ["http://localhost:3000", "https://salesly.example"]


def test_pending_timeout_must_exceed_an_evaluations_worst_case(env: pytest.MonkeyPatch) -> None:
    assert MODEL_CALL_TRIES == MAX_RETRIES + 1
    env.setenv("LLM_TIMEOUT_SECONDS", "60")
    env.setenv("PENDING_TIMEOUT_SECONDS", "720")
    with pytest.raises(ConfigurationError, match=r"set it above 720 s.*unset to use 780 s"):
        load_settings()
    env.setenv("PENDING_TIMEOUT_SECONDS", "721")
    assert load_settings().effective_pending_timeout_seconds == 721
    for not_finite in ("inf", "nan"):
        env.setenv("PENDING_TIMEOUT_SECONDS", not_finite)
        with pytest.raises(ConfigurationError, match="PENDING_TIMEOUT_SECONDS"):
            load_settings()


def test_pending_timeout_unset_follows_the_llm_timeout(env: pytest.MonkeyPatch) -> None:
    env.delenv("PENDING_TIMEOUT_SECONDS", raising=False)
    settings = load_settings()
    assert settings.pending_timeout_seconds is None
    assert settings.effective_pending_timeout_seconds == DEFAULT_PENDING_TIMEOUT_SECONDS == 780
    env.setenv("LLM_TIMEOUT_SECONDS", "300")  # a slow local model, with nothing else to change
    assert load_settings().effective_pending_timeout_seconds == 4 * 3 * 300 + 60


def test_answer_limit_cannot_exceed_the_database_limit(env: pytest.MonkeyPatch) -> None:
    env.setenv("MAX_ANSWER_CHARS", "6001")
    with pytest.raises(ConfigurationError, match="MAX_ANSWER_CHARS"):
        load_settings()


def test_estimated_cost_per_attempt_uses_the_price_table(settings: Settings) -> None:
    # grader 3000 in / 1200 out at $1/$5, coach 3200 in / 350 out at $0.10/$0.50 per million
    assert estimated_attempt_cost(settings) == Decimal("0.0095")  # 0.009 + 0.000495


def test_env_example_leaves_the_image_model_cache_alone() -> None:
    """docker run --env-file .env would let an empty value override /opt/fastembed."""
    example = Path(__file__).parents[3] / ".env.example"  # the repository's only env file
    assigned = {
        line.split("=", 1)[0]
        for line in example.read_text().splitlines()
        if "=" in line and not line.startswith("#")
    }
    assert "EMBEDDING_CACHE_DIR" not in assigned
