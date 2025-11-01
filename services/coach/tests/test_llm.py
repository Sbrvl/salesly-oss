from decimal import Decimal

from langchain_core.messages import AIMessage

from coach.config import ModelPrice
from coach.llm import usage_from_message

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
