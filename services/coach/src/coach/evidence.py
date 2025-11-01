"""Deterministic check that the grader's quotes really appear in the answer.

Both texts are reduced to lower-case word tokens (curly and straight apostrophes unified,
punctuation and spacing ignored). A quote matches the window of answer tokens with the highest
similarity, if that similarity reaches MATCH_THRESHOLD. Offsets always refer to the original
answer, so the UI can highlight exactly what the user wrote.
"""

import re
from collections.abc import Iterable
from dataclasses import dataclass
from difflib import SequenceMatcher

from coach.domain import Evidence

MATCH_THRESHOLD = 0.9
MIN_QUOTE_WORDS = 2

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


def _window_sizes(quote_length: int) -> list[int]:
    return [size for size in (quote_length, quote_length - 1, quote_length + 1) if size > 0]


def _best_window(quote: str, quote_length: int, tokens: list[_Token]) -> tuple[int, int] | None:
    """Return (first, last) token indexes of the most similar window, if similar enough."""
    matcher = SequenceMatcher(autojunk=False)
    matcher.set_seq2(quote)
    best: tuple[float, int, int] | None = None
    for size in _window_sizes(quote_length):
        for first in range(len(tokens) - size + 1):
            matcher.set_seq1(" ".join(token.text for token in tokens[first : first + size]))
            if matcher.real_quick_ratio() < MATCH_THRESHOLD:
                continue
            if matcher.quick_ratio() < MATCH_THRESHOLD:
                continue
            ratio = matcher.ratio()
            if ratio >= MATCH_THRESHOLD and (best is None or ratio > best[0]):
                best = (ratio, first, first + size - 1)
    return None if best is None else (best[1], best[2])


def locate(quote: str, answer: str) -> Evidence | None:
    """Find a quote in the answer, tolerating small differences in wording or punctuation."""
    quote_tokens = _tokenize(quote)
    if len(quote_tokens) < MIN_QUOTE_WORDS:
        return None
    tokens = _tokenize(answer)
    window = _best_window(" ".join(t.text for t in quote_tokens), len(quote_tokens), tokens)
    if window is None:
        return None
    start, end = tokens[window[0]].start, tokens[window[1]].end
    return Evidence(quote=answer[start:end], start=start, end=end)


def verify_quotes(quotes: Iterable[str], answer: str) -> list[Evidence]:
    """Keep the quotes found in the answer, without duplicate spans, in answer order."""
    spans = {(found.start, found.end): found for q in quotes if (found := locate(q, answer))}
    return [spans[key] for key in sorted(spans)]
