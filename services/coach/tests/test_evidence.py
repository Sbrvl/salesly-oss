import pytest

from coach.evidence import locate, verify_quotes

ANSWER = (
    "I hear you \N{EN DASH} budget matters.\n\nI\N{RIGHT SINGLE QUOTATION MARK}d love to "
    "understand   what you\N{RIGHT SINGLE QUOTATION MARK}re comparing us against, "
    "because teams like yours usually save ten hours a week."
)


def test_exact_quote_maps_to_original_offsets() -> None:
    found = locate("budget matters", ANSWER)
    assert found is not None
    assert ANSWER[found.start : found.end] == found.quote == "budget matters"


@pytest.mark.parametrize(
    "quote",
    [
        "BUDGET MATTERS!",
        "I'd love to understand what you're comparing us against",
        "\N{LEFT DOUBLE QUOTATION MARK}i\N{RIGHT SINGLE QUOTATION MARK}d love to understand"
        "\N{RIGHT DOUBLE QUOTATION MARK}",
        "understand what you're\ncomparing   us",
    ],
)
def test_ignores_case_punctuation_curly_quotes_and_spacing(quote: str) -> None:
    assert locate(quote, ANSWER) is not None


def test_offsets_cover_original_text_with_its_own_spacing_and_apostrophes() -> None:
    found = locate("understand what you're comparing us", ANSWER)
    assert found is not None
    assert found.quote == "understand   what you\N{RIGHT SINGLE QUOTATION MARK}re comparing us"


def test_tolerates_a_small_typo() -> None:
    found = locate("teams like yours usualy save ten hours a week", ANSWER)
    assert found is not None
    assert found.quote == "teams like yours usually save ten hours a week"


def test_tolerates_one_dropped_word() -> None:
    found = locate("teams like yours save ten hours a week", ANSWER)
    assert found is not None
    assert found.quote.startswith("teams like yours")


@pytest.mark.parametrize(
    "quote",
    [
        "we will give you a twenty percent discount",
        "teams like ours often save five days a month",
        "budget",
        "",
        "!!!",
    ],
)
def test_rejects_fabricated_paraphrased_or_trivial_quotes(quote: str) -> None:
    assert locate(quote, ANSWER) is None


def test_verify_quotes_drops_misses_dedupes_and_orders_by_position() -> None:
    evidence = verify_quotes(
        ["save ten hours a week", "invented sentence that never appears", "budget matters"] * 2,
        ANSWER,
    )
    assert [e.quote for e in evidence] == ["budget matters", "save ten hours a week"]


def test_empty_answer_has_no_evidence() -> None:
    assert verify_quotes(["budget matters"], "") == []
