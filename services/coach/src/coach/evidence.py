"""Deterministic check that the grader's quotes really appear in the answer.

The answer is NFC-normalised when it is received; quotes are normalised here. Both are reduced
to lower-case word tokens (curly and straight apostrophes unified, punctuation and spacing
ignored). A quote matches the window of answer tokens with the highest similarity, if that
similarity reaches MATCH_THRESHOLD.

Matching cost is bounded: quotes longer than MAX_QUOTE_WORDS are rejected, windows are ranked by
how many quote words they share (a sliding count), and the character-level ratio runs only on the
best MAX_CANDIDATES windows.

Offsets refer to the original answer in UTF-16 code units, because the consumers are browsers
that index strings in UTF-16 (an emoji counts as two).
"""

import heapq
import re
import unicodedata
from collections import Counter
from collections.abc import Iterable, Iterator
from dataclasses import dataclass
from difflib import SequenceMatcher

from coach.domain import Evidence

MATCH_THRESHOLD = 0.9
MIN_QUOTE_WORDS = 3
MAX_QUOTE_WORDS = 40
MAX_CANDIDATES = 12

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


def _shared_words(quote: Counter[str], words: list[str], size: int) -> Iterator[tuple[int, int]]:
    """Yield (first, shared) for each window of size words: how many quote words it contains."""
    window: Counter[str] = Counter()
    shared = 0
    for index, word in enumerate(words):
        if window[word] < quote[word]:
            shared += 1
        window[word] += 1
        if index >= size:
            old = words[index - size]
            window[old] -= 1
            if window[old] < quote[old]:
                shared -= 1
        if index >= size - 1:
            yield index - size + 1, shared


def _best_window(quote_words: list[str], tokens: list[_Token]) -> tuple[int, int] | None:
    """Return (first, last) token indexes of the most similar window, if similar enough."""
    length = len(quote_words)
    counts = Counter(quote_words)
    words = [token.text for token in tokens]
    candidates = heapq.nsmallest(
        MAX_CANDIDATES,
        (
            (-shared, first, size)
            for size in (length, length - 1, length + 1)
            if 0 < size <= len(words)
            for first, shared in _shared_words(counts, words, size)
        ),
    )
    matcher = SequenceMatcher(autojunk=False)
    matcher.set_seq2(" ".join(quote_words))
    best: tuple[float, int, int] | None = None
    for _, first, size in candidates:
        matcher.set_seq1(" ".join(words[first : first + size]))
        if matcher.real_quick_ratio() < MATCH_THRESHOLD or matcher.quick_ratio() < MATCH_THRESHOLD:
            continue
        ratio = matcher.ratio()
        if ratio >= MATCH_THRESHOLD and (best is None or ratio > best[0]):
            best = (ratio, first, first + size - 1)
            if ratio == 1:
                break
    return None if best is None else (best[1], best[2])


def locate(quote: str, answer: str) -> Evidence | None:
    """Find a quote in the answer, tolerating small differences in wording or punctuation."""
    quote_words = [token.text for token in _tokenize(unicodedata.normalize("NFC", quote))]
    if not MIN_QUOTE_WORDS <= len(quote_words) <= MAX_QUOTE_WORDS:
        return None
    tokens = _tokenize(answer)
    window = _best_window(quote_words, tokens)
    if window is None:
        return None
    return evidence_at(answer, tokens[window[0]].start, tokens[window[1]].end)


def verify_quotes(quotes: Iterable[str], answer: str) -> list[Evidence]:
    """Keep the quotes found in the answer, without duplicate spans, in answer order."""
    spans = {(found.start, found.end): found for q in quotes if (found := locate(q, answer))}
    return [spans[key] for key in sorted(spans)]
