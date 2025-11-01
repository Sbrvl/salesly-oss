"""Delivery metrics from word timestamps. Pure code, reported next to the score, never in it."""

import re
from collections import Counter
from collections.abc import Sequence
from itertools import pairwise
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MAX_REPORTED_PAUSES = 200
LONG_PAUSE_SECONDS = 1.5
# Without punctuation from the recogniser, a gap this long is read as a sentence boundary.
SENTENCE_GAP_SECONDS = 0.6

type FillerName = Literal[
    "um", "uh", "erm", "like", "you know", "basically", "actually", "sort of", "kind of",
    "i mean", "literally", "so",
]  # fmt: skip

_SINGLE_FILLERS: dict[str, FillerName] = {
    "um": "um",
    "umm": "um",
    "uh": "uh",
    "uhh": "uh",
    "erm": "erm",
    "basically": "basically",
    "actually": "actually",
    "literally": "literally",
}
_PAIR_FILLERS: dict[tuple[str, str], FillerName] = {
    ("you", "know"): "you know",
    ("i", "mean"): "i mean",
}
_HEDGES: dict[tuple[str, str], FillerName] = {
    ("sort", "of"): "sort of",
    ("kind", "of"): "kind of",
}
# "what kind of tool" is not a hedge; "it's kind of slow" is.
_HEDGE_IS_LITERAL_AFTER = {
    "what",
    "which",
    "this",
    "that",
    "the",
    "a",
    "any",
    "some",
    "every",
    "same",
}
# "I like", "would like", "looks like", "something like": verb or comparison, not filler.
_LIKE_IS_LITERAL_AFTER = {
    "i", "you", "we", "they", "he", "she", "would", "i'd", "we'd", "you'd", "they'd", "really",
    "feel", "feels", "felt", "look", "looks", "looked", "sound", "sounds", "seem", "seems",
    "something", "anything", "nothing", "things", "don't", "didn't", "doesn't", "just", "much",
}  # fmt: skip
_SENTENCE_END = re.compile(r"[.?!]$")
_NOT_WORD = re.compile(r"[^\w']+")


class Word(BaseModel):
    word: str
    start: float = Field(ge=0)
    end: float = Field(ge=0)


class Pause(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start: float
    end: float
    seconds: float


class DeliveryMetrics(BaseModel):
    model_config = ConfigDict(extra="forbid")

    word_count: int = Field(ge=0)
    speaking_seconds: float = Field(ge=0)
    words_per_minute: float = Field(ge=0)
    filler_count: int = Field(ge=0)
    fillers_per_100_words: float = Field(ge=0)
    fillers: dict[FillerName, int]
    long_pauses: list[Pause] = Field(max_length=MAX_REPORTED_PAUSES)
    longest_monologue_seconds: float = Field(ge=0)


def _normalise(word: str) -> str:
    return _NOT_WORD.sub("", word.casefold().replace("\N{RIGHT SINGLE QUOTATION MARK}", "'"))


def _starts_sentence(words: Sequence[Word], index: int) -> bool:
    if index == 0:
        return True
    previous = words[index - 1]
    gap = words[index].start - previous.end
    return bool(_SENTENCE_END.search(previous.word.strip())) or gap >= SENTENCE_GAP_SECONDS


def _filler_at(
    words: Sequence[Word], tokens: Sequence[str], index: int
) -> tuple[FillerName, int] | None:
    """The filler starting at index and how many words it spans, if any."""
    current = tokens[index]
    before = tokens[index - 1] if index > 0 else ""
    pair = (current, tokens[index + 1]) if index + 1 < len(tokens) else None
    if pair in _PAIR_FILLERS:
        return _PAIR_FILLERS[pair], 2
    if pair in _HEDGES and before not in _HEDGE_IS_LITERAL_AFTER:
        return _HEDGES[pair], 2
    if current in _SINGLE_FILLERS:
        return _SINGLE_FILLERS[current], 1
    if current == "like" and before not in _LIKE_IS_LITERAL_AFTER:
        return "like", 1
    if current == "so" and _starts_sentence(words, index):
        return "so", 1
    return None


def count_fillers(words: Sequence[Word]) -> Counter[FillerName]:
    tokens = [_normalise(word.word) for word in words]
    counts: Counter[FillerName] = Counter()
    index = 0
    while index < len(tokens):
        found = _filler_at(words, tokens, index)
        if found is None:
            index += 1
            continue
        counts[found[0]] += 1
        index += found[1]
    return counts


def long_pauses(words: Sequence[Word], threshold: float = LONG_PAUSE_SECONDS) -> list[Pause]:
    return [
        Pause(start=before.end, end=after.start, seconds=round(after.start - before.end, 2))
        for before, after in pairwise(words)
        if after.start - before.end > threshold
    ]


def longest_monologue(words: Sequence[Word], pauses: Sequence[Pause]) -> float:
    """Longest stretch of speech not broken by a long pause."""
    if not words:
        return 0.0
    edges = [words[0].start, *[edge for p in pauses for edge in (p.start, p.end)], words[-1].end]
    stretches = [end - start for start, end in zip(edges[::2], edges[1::2], strict=True)]
    return round(max(stretches), 2)


def delivery_metrics(words: Sequence[Word]) -> DeliveryMetrics:
    ordered = sorted(words, key=lambda word: word.start)
    spoken = [word for word in ordered if _normalise(word.word)]
    speaking = spoken[-1].end - spoken[0].start if spoken else 0.0
    fillers = count_fillers(spoken)
    filler_count = sum(fillers.values())
    pauses = long_pauses(spoken)
    return DeliveryMetrics(
        word_count=len(spoken),
        speaking_seconds=round(speaking, 2),
        words_per_minute=round(len(spoken) / speaking * 60, 1) if speaking > 0 else 0.0,
        filler_count=filler_count,
        fillers_per_100_words=round(100 * filler_count / len(spoken), 1) if spoken else 0.0,
        fillers=dict(fillers.most_common()),
        long_pauses=pauses[:MAX_REPORTED_PAUSES],
        longest_monologue_seconds=longest_monologue(spoken, pauses),
    )
