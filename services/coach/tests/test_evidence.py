import time
import unicodedata

import pytest

from coach.evidence import MAX_QUOTE_WORDS, locate, verify_quotes

ANSWER = (
    "I hear you \N{EN DASH} budget matters.\n\nI\N{RIGHT SINGLE QUOTATION MARK}d love to "
    "understand   what you\N{RIGHT SINGLE QUOTATION MARK}re comparing us against, "
    "because teams like yours usually save ten hours a week."
)


def test_exact_quote_maps_to_original_offsets() -> None:
    found = locate("you budget matters", ANSWER)
    assert found is not None
    assert ANSWER[found.start : found.end] == found.quote == "you \N{EN DASH} budget matters"


@pytest.mark.parametrize(
    "quote",
    [
        "YOU - BUDGET MATTERS!",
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
        "budget matters",
        "",
        "!!!",
    ],
)
def test_rejects_fabricated_paraphrased_or_trivial_quotes(quote: str) -> None:
    assert locate(quote, ANSWER) is None


def test_verify_quotes_drops_misses_dedupes_and_orders_by_position() -> None:
    evidence = verify_quotes(
        ["save ten hours a week", "invented sentence that never appears", "you budget matters"] * 2,
        ANSWER,
    )
    assert [e.quote for e in evidence] == [
        "you \N{EN DASH} budget matters",
        "save ten hours a week",
    ]


def test_empty_answer_has_no_evidence() -> None:
    assert verify_quotes(["you budget matters"], "") == []


def test_quotes_over_the_word_cap_are_rejected() -> None:
    answer = " ".join(f"w{i}" for i in range(MAX_QUOTE_WORDS + 5))
    assert locate(" ".join(answer.split()[:MAX_QUOTE_WORDS]), answer) is not None
    assert locate(" ".join(answer.split()[: MAX_QUOTE_WORDS + 1]), answer) is None


def test_worst_case_matching_is_bounded() -> None:
    """Repetitive text defeats difflib's quick filters; only a few windows may reach ratio()."""
    answer = " ".join(f"word{i % 50}" for i in range(1100))
    quotes = [" ".join(f"word{i % 50}" for i in range(MAX_QUOTE_WORDS - 1)) + " zzz"] * 3
    started = time.perf_counter()
    verify_quotes(quotes, answer)
    assert time.perf_counter() - started < 0.1


def test_offsets_are_utf16_code_units() -> None:
    answer = "\N{GRINNING FACE}\N{GRINNING FACE} great point. We save ten hours a week."
    found = locate("save ten hours a week", answer)
    assert found is not None
    assert (found.start, found.end) == (21, 42)  # code points 19 to 40; each emoji is 2 units
    utf16 = answer.encode("utf-16-le")
    assert utf16[found.start * 2 : found.end * 2].decode("utf-16-le") == found.quote


E_ACUTE = "\N{LATIN SMALL LETTER E WITH ACUTE}"
PHRASE = f"caf{E_ACUTE} r{E_ACUTE}sum{E_ACUTE} pipeline d{E_ACUTE}cision"


def test_decomposed_quote_matches_a_composed_answer() -> None:
    found = locate(unicodedata.normalize("NFD", PHRASE), f"Our {PHRASE} process works.")
    assert found is not None
    assert found.quote == PHRASE
