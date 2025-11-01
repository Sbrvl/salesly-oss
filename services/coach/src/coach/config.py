"""Service configuration, read from the environment and validated at startup."""

from decimal import Decimal
from typing import Annotated, Literal, Self

from pydantic import (
    AnyHttpUrl,
    BaseModel,
    Field,
    SecretStr,
    ValidationError,
    field_validator,
    model_validator,
)
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class ModelPrice(BaseModel):
    """USD per million tokens, used when the provider does not report a cost."""

    input_per_million: Decimal = Field(ge=0)
    output_per_million: Decimal = Field(ge=0)


DEFAULT_MODEL_PRICES = {
    "openai/gpt-6.1-terra": ModelPrice(input_per_million=Decimal(1), output_per_million=Decimal(5)),
    "anthropic/claude-haiku-5.5": ModelPrice(
        input_per_million=Decimal("0.10"), output_per_million=Decimal("0.50")
    ),
}


class StoreSettings(BaseSettings):
    """What the scenario embedding backfill needs: the database and the embedding model."""

    model_config = SettingsConfigDict(
        env_file=".env", env_ignore_empty=True, extra="ignore", frozen=True
    )

    database_url: SecretStr
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    # Where fastembed keeps the model; the Docker image bakes it in at build time.
    embedding_cache_dir: str | None = None


class ModelSettings(BaseSettings):
    """What the language models need; the calibration evals load only this."""

    model_config = SettingsConfigDict(
        env_file=".env", env_ignore_empty=True, extra="ignore", frozen=True
    )

    llm_base_url: AnyHttpUrl = AnyHttpUrl("https://openrouter.ai/api/v1")
    llm_api_key: SecretStr
    grader_model: str = "openai/gpt-6.1-terra"
    coach_model: str = "anthropic/claude-haiku-5.5"
    model_prices: dict[str, ModelPrice] = Field(default_factory=dict)
    # Raise for slow local models; each call is also retried twice.
    llm_timeout_seconds: float = Field(default=60, gt=0)
    # Sent as reasoning_effort when set; "none" turns thinking off on local models such as Ollama.
    llm_reasoning_effort: Literal["none", "minimal", "low", "medium", "high"] | None = None
    app_url: str = "https://github.com/Sbrvl/salesly-oss"
    # Model calls in flight at once per process; 1 suits a single-request local server (Ollama).
    llm_max_concurrency: int = Field(default=4, ge=1)

    @field_validator("model_prices", mode="after")
    @classmethod
    def _merge_default_prices(cls, prices: dict[str, ModelPrice]) -> dict[str, ModelPrice]:
        return {**DEFAULT_MODEL_PRICES, **prices}

    @model_validator(mode="after")
    def _check_prices(self) -> Self:
        for model in (self.grader_model, self.coach_model):
            if model not in self.model_prices:
                raise ValueError(f"MODEL_PRICES has no entry for {model}")
        return self


# An evaluation's longest chain: grade, one regrade, follow-ups, coaching.
SEQUENTIAL_MODEL_CALLS = 4
# llm.MAX_RETRIES + 1 (tests/test_config.py keeps them equal; llm imports this module).
MODEL_CALL_TRIES = 3


# Added to the worst case when PENDING_TIMEOUT_SECONDS is unset.
PENDING_MARGIN_SECONDS = 60.0


def evaluation_worst_case_seconds(settings: ModelSettings) -> float:
    """The longest an evaluation can take; the coach stops one there and fails it."""
    return SEQUENTIAL_MODEL_CALLS * MODEL_CALL_TRIES * settings.llm_timeout_seconds


class Settings(StoreSettings, ModelSettings):
    supabase_url: AnyHttpUrl
    # The `iss` claim, when tokens are issued under another URL than the one the coach reaches,
    # as in Docker Compose (host.docker.internal) against a local stack. Empty: derived.
    supabase_jwt_issuer: str | None = None
    supabase_jwt_audience: str = "authenticated"
    # Local development only: the local Supabase stack may sign tokens with HS256.
    supabase_jwt_secret: SecretStr | None = None

    stt_base_url: AnyHttpUrl = AnyHttpUrl("https://api.groq.com/openai/v1")
    # Voice answers are enabled only when this is set.
    stt_api_key: SecretStr | None = None
    stt_model: str = "whisper-large-v3-turbo"
    # Transcriptions each user may request in any rolling 24 hours; each is paid for.
    daily_transcription_limit: int = Field(default=60, ge=1)

    daily_attempt_limit: int = Field(default=30, ge=1)
    # Safety budget across all users, so a flood of new accounts cannot run up the model bill.
    global_daily_attempt_limit: int = Field(default=2000, ge=1)
    max_answer_chars: int = Field(default=6000, ge=1, le=6000)
    # A pending attempt older than this is treated as failed, so a crashed evaluation cannot hold
    # its round moment for good. Unset: the worst case plus PENDING_MARGIN_SECONDS, derived from
    # LLM_TIMEOUT_SECONDS; a value set explicitly must exceed the worst case (see _check_pending).
    pending_timeout_seconds: float | None = Field(default=None, gt=0, allow_inf_nan=False)

    langfuse_public_key: str | None = None
    langfuse_secret_key: SecretStr | None = None
    langfuse_host: AnyHttpUrl | None = None

    allowed_origins: Annotated[list[str], NoDecode] = Field(default_factory=list)

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def _split_origins(cls, origins: object) -> object:
        if isinstance(origins, str):
            return [origin.strip() for origin in origins.split(",") if origin.strip()]
        return origins

    @model_validator(mode="after")
    def _check_pending(self) -> Self:
        worst_case = evaluation_worst_case_seconds(self)
        if self.pending_timeout_seconds is not None and self.pending_timeout_seconds <= worst_case:
            raise ValueError(
                f"PENDING_TIMEOUT_SECONDS must exceed an evaluation's worst case: set it above"
                f" {worst_case:g} s (4 model calls x 3 tries x LLM_TIMEOUT_SECONDS), or leave it"
                f" unset to use {worst_case + PENDING_MARGIN_SECONDS:g} s"
            )
        return self

    @property
    def effective_pending_timeout_seconds(self) -> float:
        """PENDING_TIMEOUT_SECONDS, or when unset the worst case plus PENDING_MARGIN_SECONDS."""
        if self.pending_timeout_seconds is not None:
            return self.pending_timeout_seconds
        return evaluation_worst_case_seconds(self) + PENDING_MARGIN_SECONDS

    @model_validator(mode="after")
    def _check_langfuse(self) -> Self:
        if (self.langfuse_public_key is None) != (self.langfuse_secret_key is None):
            raise ValueError("set both LANGFUSE_PUBLIC_KEY and LANGFUSE_SECRET_KEY, or neither")
        return self

    @property
    def supabase_issuer(self) -> str:
        return self.supabase_jwt_issuer or self.supabase_auth_url

    @property
    def supabase_auth_url(self) -> str:
        return f"{str(self.supabase_url).rstrip('/')}/auth/v1"

    @property
    def langfuse_enabled(self) -> bool:
        return self.langfuse_public_key is not None


class ConfigurationError(RuntimeError):
    """Raised at startup when the environment is incomplete or invalid."""


def load_settings() -> Settings:
    return load(Settings)


def load[S: BaseSettings](settings_type: type[S]) -> S:
    """Read settings, reporting problems by variable name without echoing any value."""
    try:
        return settings_type()
    except ValidationError as error:
        problems = "; ".join(
            f"{'.'.join(str(part) for part in issue['loc']).upper() or 'settings'}: {issue['msg']}"
            for issue in error.errors(include_input=False, include_url=False)
        )
        raise ConfigurationError(f"invalid coach configuration: {problems}") from None
