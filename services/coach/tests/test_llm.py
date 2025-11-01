from decimal import Decimal

import anyio
import pytest
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage

from coach.config import ModelPrice, Settings
from coach.llm import ModelRole, OpenRouterModels, _chat_model, usage_from_message

PRICE = ModelPrice(input_per_million=Decimal(1), output_per_million=Decimal(5))
TOKENS = {"input_tokens": 1000, "output_tokens": 200, "total_tokens": 1200}


def test_uses_the_cost_openrouter_reports() -> None:
    message = AIMessage(
        "{}",
        usage_metadata=TOKENS,
        response_metadata={"token_usage": {"prompt_tokens": 1000, "cost": 0.0042}},
    )
    usage = usage_from_message(message, "m", PRICE)
    assert (usage.input_tokens, usage.output_tokens, usage.cost_usd) == (
        1000,
        200,
        Decimal("0.0042"),
    )


def test_falls_back_to_the_price_table() -> None:
    usage = usage_from_message(AIMessage("hi", usage_metadata=TOKENS), "m", PRICE)
    assert usage.cost_usd == Decimal("0.002")


def test_missing_usage_counts_as_zero() -> None:
    usage = usage_from_message(AIMessage("hi"), "m", PRICE)
    assert (usage.input_tokens, usage.output_tokens, usage.cost_usd) == (0, 0, Decimal(0))


@pytest.mark.parametrize(("effort", "sent"), [(None, False), ("none", True)])
def test_reasoning_effort_is_sent_only_when_configured(
    settings: Settings, effort: str | None, sent: bool
) -> None:
    configured = settings.model_copy(update={"llm_reasoning_effort": effort})
    payload = _chat_model(configured, ModelRole.GRADER, streaming=False)._get_request_payload(
        [HumanMessage("hi")]
    )
    assert ("reasoning_effort" in payload) is sent


class CountingChat:
    def __init__(self) -> None:
        self.running = 0
        self.most = 0

    async def ainvoke(self, messages: list[BaseMessage]) -> AIMessage:
        self.running += 1
        self.most = max(self.most, self.running)
        await anyio.sleep(0.01)
        self.running -= 1
        return AIMessage("ok", usage_metadata=TOKENS)


async def test_llm_max_concurrency_one_runs_model_calls_one_at_a_time(settings: Settings) -> None:
    models = OpenRouterModels(settings.model_copy(update={"llm_max_concurrency": 1}))
    chat = CountingChat()
    models._streaming_chat = dict.fromkeys(ModelRole, chat)  # type: ignore[arg-type]
    async with anyio.create_task_group() as group:
        for _ in range(3):
            group.start_soon(models.text, ModelRole.COACH, [])
    assert chat.most == 1
