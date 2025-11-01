"""The two model calls the graph needs, behind a protocol so tests can script them."""

from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum
from typing import Protocol

import anyio
from langchain_core.messages import AIMessage, BaseMessage
from langchain_openai import ChatOpenAI
from pydantic import BaseModel

from coach.config import ModelPrice, ModelSettings
from coach.domain import Usage

MAX_RETRIES = 2
_PER_MILLION = Decimal(1_000_000)


class ModelRole(StrEnum):
    GRADER = "grader"
    COACH = "coach"


MAX_OUTPUT_TOKENS = {ModelRole.GRADER: 4000, ModelRole.COACH: 600}


def model_for(settings: ModelSettings, role: ModelRole) -> str:
    return settings.grader_model if role is ModelRole.GRADER else settings.coach_model


class ModelOutputError(Exception):
    """The model answered, but not with output matching the requested schema."""


@dataclass(frozen=True, slots=True)
class Completion[T]:
    value: T
    usage: Usage


class LanguageModels(Protocol):
    async def structured[S: BaseModel](
        self, role: ModelRole, messages: list[BaseMessage], schema: type[S]
    ) -> Completion[S]: ...

    async def text(self, role: ModelRole, messages: list[BaseMessage]) -> Completion[str]:
        """Run inside the graph, the tokens reach the client through the messages stream."""
        ...


# Token counts of a typical attempt, for the cost estimate shown before practising.
TYPICAL_CALLS = (
    (ModelRole.GRADER, 3000, 1200),
    (ModelRole.COACH, 1500, 150),
    (ModelRole.COACH, 1700, 200),
)


def estimated_attempt_cost(settings: ModelSettings) -> Decimal:
    total = sum(
        (
            estimate_cost(
                settings.model_prices[model_for(settings, role)], input_tokens, output_tokens
            )
            for role, input_tokens, output_tokens in TYPICAL_CALLS
        ),
        Decimal(0),
    )
    return total.quantize(Decimal("0.0001"))


def estimate_cost(price: ModelPrice, input_tokens: int, output_tokens: int) -> Decimal:
    return (input_tokens * price.input_per_million + output_tokens * price.output_per_million) / (
        _PER_MILLION
    )


def usage_from_message(message: AIMessage, model: str, price: ModelPrice) -> Usage:
    """Prefer the cost the provider reports (OpenRouter usage.cost), else use the price table."""
    tokens = message.usage_metadata
    input_tokens = tokens["input_tokens"] if tokens else 0
    output_tokens = tokens["output_tokens"] if tokens else 0
    reported = (message.response_metadata.get("token_usage") or {}).get("cost")
    cost = (
        Decimal(str(reported))
        if reported is not None
        else estimate_cost(price, input_tokens, output_tokens)
    )
    return Usage(model=model, input_tokens=input_tokens, output_tokens=output_tokens, cost_usd=cost)


def _chat_model(settings: ModelSettings, role: ModelRole, *, streaming: bool) -> ChatOpenAI:
    """Structured calls never stream: whole responses carry both token counts and the cost."""
    return ChatOpenAI(
        model=model_for(settings, role),
        base_url=str(settings.llm_base_url),
        api_key=settings.llm_api_key,
        default_headers={"HTTP-Referer": settings.app_url, "X-Title": "Salesly"},
        extra_body={"provider": {"require_parameters": True, "data_collection": "deny"}},
        max_tokens=MAX_OUTPUT_TOKENS[role],
        timeout=settings.llm_timeout_seconds,
        reasoning_effort=settings.llm_reasoning_effort,
        max_retries=MAX_RETRIES,
        stream_usage=True,
        disable_streaming=not streaming,
    )


class OpenRouterModels:
    """Production models: any OpenAI-compatible endpoint, OpenRouter by default."""

    def __init__(self, settings: ModelSettings) -> None:
        self._models = {role: model_for(settings, role) for role in ModelRole}
        self._prices = settings.model_prices
        self._structured_chat = {
            role: _chat_model(settings, role, streaming=False) for role in ModelRole
        }
        self._streaming_chat = {
            role: _chat_model(settings, role, streaming=True) for role in ModelRole
        }
        self._slots = anyio.Semaphore(settings.llm_max_concurrency)

    def _usage(self, role: ModelRole, message: AIMessage) -> Usage:
        model = self._models[role]
        return usage_from_message(message, model, self._prices[model])

    async def structured[S: BaseModel](
        self, role: ModelRole, messages: list[BaseMessage], schema: type[S]
    ) -> Completion[S]:
        runnable = self._structured_chat[role].with_structured_output(
            schema, method="json_schema", strict=True, include_raw=True
        )
        async with self._slots:
            result = await runnable.ainvoke(messages)
        parsed, raw = result["parsed"], result["raw"]
        if not isinstance(parsed, schema) or not isinstance(raw, AIMessage):
            raise ModelOutputError(f"{self._models[role]} returned no valid {schema.__name__}")
        return Completion(value=parsed, usage=self._usage(role, raw))

    async def text(self, role: ModelRole, messages: list[BaseMessage]) -> Completion[str]:
        async with self._slots:
            message = await self._streaming_chat[role].ainvoke(messages)
        return Completion(value=message.text.strip(), usage=self._usage(role, message))
