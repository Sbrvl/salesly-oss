"""Delivery metrics from word timestamps. Pure code, reported next to the score, never in it."""

import re
from bisect import bisect_left
from collections import Counter
from collections.abc import Sequence
from itertools import pairwise
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from coach.audio import MAX_AUDIO_SECONDS

MAX_REPORTED_PAUSES = 200
LONG_PAUSE_SECONDS = 1.5
# Recognisers put no punctuation on word timestamps, so a sentence starts at a segment boundary
# or after a gap this long.
SENTENCE_GAP_SECONDS = 0.6
# "like" is a filler only where speech is hesitant: at a sentence start, right after another
# filler, or before a pause this long ("it was, like, slow"), never in "companies like yours".
LIKE_PAUSE_SECONDS = 0.3
# Bounds for client-sent metrics: the longest answer at a pace nobody exceeds.
MAX_WORDS_PER_MINUTE = 600
MAX_WORDS = MAX_AUDIO_SECONDS * MAX_WORDS_PER_MINUTE // 60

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
# "what kind of tool" is not a hedge; "it's kind of slow" is.
_HEDGE_IS_LITERAL_AFTER = frozenset(
    {"what", "which", "this", "that", "the", "a", "any", "some", "every", "same"}
)
# "do you know your churn rate", "you know what", "what I mean is": questions and plain phrases.
_YOU_KNOW_IS_LITERAL_AFTER = frozenset({"do", "did", "don't", "if", "as", "would", "what"})
_YOU_KNOW_IS_LITERAL_BEFORE = frozenset({"what", "how", "if", "that", "the"})
# Two-word fillers, with the words before and after them that make them literal.
_PAIR_FILLERS: dict[tuple[str, str], tuple[FillerName, frozenset[str], frozenset[str]]] = {
    ("you", "know"): ("you know", _YOU_KNOW_IS_LITERAL_AFTER, _YOU_KNOW_IS_LITERAL_BEFORE),
    ("i", "mean"): ("i mean", frozenset({"what", "i"}), frozenset()),
    ("sort", "of"): ("sort of", _HEDGE_IS_LITERAL_AFTER, frozenset()),
    ("kind", "of"): ("kind of", _HEDGE_IS_LITERAL_AFTER, frozenset()),
}
# "I like", "would like", "looks like", "something like": verb or comparison, never filler.
_LIKE_IS_LITERAL_AFTER = {
    "i", "you", "we", "they", "he", "she", "would", "i'd", "we'd", "you'd", "they'd", "really",
    "feel", "feels", "felt", "look", "looks", "looked", "sound", "sounds", "seem", "seems",
    "something", "anything", "nothing", "things", "don't", "didn't", "doesn't", "just", "much",
}  # fmt: skip
_NOT_WORD = re.compile(r"[^\w']+")


class _Interval(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)

    start: float = Field(ge=0)
    end: float = Field(ge=0)

    @model_validator(mode="after")
    def _ordered(self) -> Self:
        if self.end < self.start:
            raise ValueError("end is before start")
        return self


class Word(_Interval):
    word: str


class Segment(_Interval):
    """A stretch the recogniser transcribed as one unit; its start is a sentence boundary."""


class Pause(_Interval):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    start: float = Field(ge=0, le=MAX_AUDIO_SECONDS)
    end: float = Field(ge=0, le=MAX_AUDIO_SECONDS)
    seconds: float = Field(ge=0, le=MAX_AUDIO_SECONDS)


class DeliveryMetrics(BaseModel):
    """Also accepted from the client with a voice attempt, so every field is bounded."""

    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)

    word_count: int = Field(ge=0, le=MAX_WORDS)
    speaking_seconds: float = Field(ge=0, le=MAX_AUDIO_SECONDS)
    words_per_minute: float = Field(ge=0, le=MAX_WORDS_PER_MINUTE)
    filler_count: int = Field(ge=0, le=MAX_WORDS)
    fillers_per_100_words: float = Field(ge=0, le=100)
    fillers: dict[FillerName, Annotated[int, Field(ge=1, le=MAX_WORDS)]]
    long_pauses: list[Pause] = Field(max_length=MAX_REPORTED_PAUSES)
    longest_monologue_seconds: float = Field(ge=0, le=MAX_AUDIO_SECONDS)

    @model_validator(mode="after")
    def _consistent(self) -> Self:
        if self.filler_count != sum(self.fillers.values()):
            raise ValueError("filler_count must equal the sum of fillers")
        if self.filler_count > self.word_count:
            raise ValueError("filler_count cannot exceed word_count")
        return self


def _normalise(word: str) -> str:
    return _NOT_WORD.sub("", word.casefold().replace("\N{RIGHT SINGLE QUOTATION MARK}", "'"))


def sentence_starts(words: Sequence[Word], segments: Sequence[Segment]) -> set[int]:
    """Indexes of words that start a sentence: the first word, the first word of each segment,
    and any word after a long enough gap."""
    starts = [word.start for word in words]
    first_in_segment = {bisect_left(starts, segment.start) for segment in segments}
    after_gap = {
        index
        for index in range(1, len(words))
        if words[index].start - words[index - 1].end >= SENTENCE_GAP_SECONDS
    }
    return ({0} | first_in_segment | after_gap) & set(range(len(words)))


def _pause_after(words: Sequence[Word], index: int) -> float:
    return words[index + 1].start - words[index].end if index + 1 < len(words) else 0.0


def _filler_at(
    words: Sequence[Word],
    tokens: Sequence[str],
    index: int,
    starts_sentence: bool,
    after_filler: bool,
) -> tuple[FillerName, int] | None:
    """The filler starting at index and how many words it spans, if any."""
    current = tokens[index]
    before = tokens[index - 1] if index > 0 else ""
    after_pair = tokens[index + 2] if index + 2 < len(tokens) else ""
    pair = (current, tokens[index + 1]) if index + 1 < len(tokens) else None
    if pair in _PAIR_FILLERS:
        name, literal_after, literal_before = _PAIR_FILLERS[pair]
        return None if before in literal_after or after_pair in literal_before else (name, 2)
    if current in _SINGLE_FILLERS:
        return _SINGLE_FILLERS[current], 1
    if current == "like" and before not in _LIKE_IS_LITERAL_AFTER:
        hesitant = (
            starts_sentence or after_filler or _pause_after(words, index) >= LIKE_PAUSE_SECONDS
        )
        return ("like", 1) if hesitant else None
    if current == "so" and starts_sentence:
        return "so", 1
    return None


def count_fillers(words: Sequence[Word], segments: Sequence[Segment] = ()) -> Counter[FillerName]:
    """Words must be ordered by start time."""
    tokens = [_normalise(word.word) for word in words]
    starts = sentence_starts(words, segments)
    counts: Counter[FillerName] = Counter()
    index, previous_filler_end = 0, -1
    while index < len(tokens):
        found = _filler_at(words, tokens, index, index in starts, previous_filler_end == index)
        if found is None:
            index += 1
            continue
        counts[found[0]] += 1
        index += found[1]
        previous_filler_end = index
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


def delivery_metrics(words: Sequence[Word], segments: Sequence[Segment] = ()) -> DeliveryMetrics:
    ordered = sorted(words, key=lambda word: word.start)
    spoken = [word for word in ordered if _normalise(word.word)]
    fillers = count_fillers(spoken, segments)
    filler_count = sum(fillers.values())
    pauses = long_pauses(spoken)
    # Pace counts speaking time only: long thinking pauses are reported, not held against pace.
    elapsed = spoken[-1].end - spoken[0].start if spoken else 0.0
    speaking = max(elapsed - sum(pause.end - pause.start for pause in pauses), 0.0)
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
