"""Deterministic check that the grader's quotes really appear in the answer.

The answer is NFC-normalised when it is received; quotes are normalised here. Both are reduced
to lower-case word tokens (curly and straight apostrophes unified, punctuation and spacing
ignored). A quote matches only where the answer contains exactly the same tokens in the same
order: no fuzzy similarity, because one word ("cannot", "not", a number) can reverse a claim.

Matching cost is bounded: quotes longer than MAX_QUOTE_WORDS are rejected, so a lookup is at
most MAX_QUOTE_WORDS comparisons per answer word.

Offsets refer to the original answer in UTF-16 code units, because the consumers are browsers
that index strings in UTF-16 (an emoji counts as two).
"""

import re
import unicodedata
from collections.abc import Iterable
from dataclasses import dataclass

from coach.domain import Evidence

MIN_QUOTE_WORDS = 3
MAX_QUOTE_WORDS = 40

_LEFT, _RIGHT = "\N{LEFT SINGLE QUOTATION MARK}", "\N{RIGHT SINGLE QUOTATION MARK}"
_WORD = re.compile(rf"\w+(?:['{_LEFT}{_RIGHT}]\w+)*")
_CURLY_APOSTROPHES = str.maketrans({_LEFT: "'", _RIGHT: "'"})


@dataclass(frozen=True, slots=True)
class _Token:
    text: str
    start: int
    end: int


def _tokenize(text: str) -> list[_Token]:
    return [
        _Token(match.group().casefold().translate(_CURLY_APOSTROPHES), match.start(), match.end())
        for match in _WORD.finditer(text)
    ]


def utf16_offset(text: str, index: int) -> int:
    """Convert a code point index into text to a UTF-16 code unit index."""
    return index + sum(1 for char in text[:index] if ord(char) > 0xFFFF)


def evidence_at(text: str, start: int, end: int) -> Evidence:
    """The span text[start:end], with its offsets in UTF-16 code units."""
    return Evidence(
        quote=text[start:end], start=utf16_offset(text, start), end=utf16_offset(text, end)
    )


def locate(quote: str, answer: str) -> Evidence | None:
    """Find the first place the answer says exactly the quote's words, in the same order."""
    quote_words = [token.text for token in _tokenize(unicodedata.normalize("NFC", quote))]
    size = len(quote_words)
    if not MIN_QUOTE_WORDS <= size <= MAX_QUOTE_WORDS:
        return None
    tokens = _tokenize(answer)
    words = [token.text for token in tokens]
    for first in range(len(words) - size + 1):
        if words[first : first + size] == quote_words:
            return evidence_at(answer, tokens[first].start, tokens[first + size - 1].end)
    return None


def verify_quotes(quotes: Iterable[str], answer: str) -> list[Evidence]:
    """Keep the quotes found in the answer, without duplicate spans, in answer order."""
    spans = {(found.start, found.end): found for q in quotes if (found := locate(q, answer))}
    return [spans[key] for key in sorted(spans)]
