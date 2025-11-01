import pytest

from coach.speech import (
    LONG_PAUSE_SECONDS,
    Word,
    count_fillers,
    delivery_metrics,
    long_pauses,
)


def spoken(text: str, start: float = 0.0, step: float = 0.3, gap: float = 0.05) -> list[Word]:
    """One word every step seconds; '|' inserts a two-second pause."""
    words, clock = [], start
    for token in text.split():
        if token == "|":
            clock += 2.0
            continue
        words.append(Word(word=token, start=round(clock, 2), end=round(clock + step - gap, 2)))
        clock += step
    return words


def fillers(text: str) -> dict[str, int]:
    return {name: count for name, count in count_fillers(spoken(text)).items()}


def test_full_metrics_for_a_short_answer() -> None:
    words = [
        Word(word="So", start=0.0, end=0.3),
        Word(word="um", start=0.4, end=0.6),
        Word(word="I", start=0.7, end=0.8),
        Word(word="think", start=0.8, end=1.0),
        Word(word="we", start=1.0, end=1.1),
        Word(word="can", start=1.1, end=1.3),
        Word(word="like", start=1.3, end=1.5),
        Word(word="help.", start=1.5, end=1.8),
        Word(word="You", start=3.8, end=4.0),
        Word(word="know", start=4.0, end=4.2),
        Word(word="the", start=4.3, end=4.4),
        Word(word="team", start=4.4, end=4.7),
        Word(word="basically", start=4.7, end=5.2),
        Word(word="saves", start=5.2, end=5.5),
        Word(word="time.", start=5.5, end=6.0),
    ]
    metrics = delivery_metrics(words)
    assert metrics.word_count == 15
    assert metrics.speaking_seconds == 6.0
    assert metrics.words_per_minute == 150.0
    assert metrics.fillers == {"so": 1, "um": 1, "like": 1, "you know": 1, "basically": 1}
    assert metrics.filler_count == 5
    assert metrics.fillers_per_100_words == 33.3
    assert [(p.start, p.end, p.seconds) for p in metrics.long_pauses] == [(1.8, 3.8, 2.0)]
    assert metrics.longest_monologue_seconds == 2.2


def test_no_words_gives_zeroes() -> None:
    metrics = delivery_metrics([])
    assert (metrics.word_count, metrics.words_per_minute, metrics.fillers_per_100_words) == (
        0,
        0,
        0,
    )
    assert (metrics.long_pauses, metrics.longest_monologue_seconds) == ([], 0.0)


def test_words_are_ordered_by_time_and_punctuation_only_tokens_ignored() -> None:
    words = [Word(word="world", start=1.0, end=1.4), Word(word="hello", start=0.0, end=0.4)]
    metrics = delivery_metrics([*words, Word(word="...", start=2.0, end=2.1)])
    assert (metrics.word_count, metrics.speaking_seconds) == (2, 1.4)


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Um, uh, erm, umm.", {"um": 2, "uh": 1, "erm": 1}),
        ("It basically actually literally works", {"basically": 1, "actually": 1, "literally": 1}),
        ("I mean it works you know", {"i mean": 1, "you know": 1}),
        ("It is kind of slow and sort of pricey", {"kind of": 1, "sort of": 1}),
        ("What kind of tool and which sort of plan", {}),
        ("it was like really fast", {"like": 1}),
        ("I like it and would like more it looks like rain", {}),
        ("I\N{RIGHT SINGLE QUOTATION MARK}d like a demo", {}),
        ("we can do it and so we will", {}),
        ("So we start", {"so": 1}),
        ("That is the deal. So what now", {"so": 1}),
        ("That is the deal | so what now", {"so": 1}),
    ],
)
def test_filler_detection(text: str, expected: dict[str, int]) -> None:
    assert fillers(text) == expected


def test_a_pause_counts_only_when_longer_than_the_threshold() -> None:
    words = [
        Word(word="one", start=0.0, end=0.5),
        Word(word="two", start=0.5 + LONG_PAUSE_SECONDS, end=2.5),
        Word(word="three", start=4.1, end=4.5),
    ]
    assert [(p.start, p.end) for p in long_pauses(words)] == [(2.5, 4.1)]


def test_longest_monologue_is_the_longest_stretch_between_long_pauses() -> None:
    words = spoken("one two | three four five six | seven")
    metrics = delivery_metrics(words)
    assert len(metrics.long_pauses) == 2
    assert metrics.longest_monologue_seconds == 1.15  # four words: 3 steps + 0.25 s
