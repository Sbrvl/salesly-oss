import pytest

from coach.speech import (
    LONG_PAUSE_SECONDS,
    Segment,
    Word,
    count_fillers,
    delivery_metrics,
    long_pauses,
)


def spoken(text: str, start: float = 0.0, step: float = 0.3, gap: float = 0.05) -> list[Word]:
    """One unpunctuated word every step seconds, as recognisers return them; '|' inserts a
    two-second pause and ',' a 0.4 s hesitation."""
    words, clock = [], start
    for token in text.split():
        if token in {"|", ","}:
            clock += 2.0 if token == "|" else 0.4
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
        Word(word="help", start=1.9, end=2.2),
        Word(word="You", start=4.2, end=4.4),
        Word(word="know", start=4.4, end=4.6),
        Word(word="it", start=4.7, end=4.8),
        Word(word="basically", start=4.8, end=5.3),
        Word(word="saves", start=5.3, end=5.6),
        Word(word="time", start=5.6, end=6.0),
    ]
    metrics = delivery_metrics(words)
    assert metrics.word_count == 14
    assert metrics.speaking_seconds == 4.0  # 6.0 elapsed minus the 2.0 s pause
    assert metrics.words_per_minute == 210.0
    assert metrics.fillers == {"so": 1, "um": 1, "like": 1, "you know": 1, "basically": 1}
    assert metrics.filler_count == 5
    assert metrics.fillers_per_100_words == 35.7
    assert [(p.start, p.end, p.seconds) for p in metrics.long_pauses] == [(2.2, 4.2, 2.0)]
    assert metrics.longest_monologue_seconds == 2.2


def test_a_long_thinking_pause_does_not_slow_the_pace() -> None:
    fluent = delivery_metrics(spoken("we save teams ten hours every week"))
    paused = delivery_metrics(spoken("we save teams | ten hours every week"))
    # Only the pause's own gap is removed, so the two differ by one ordinary 0.05 s gap.
    assert paused.words_per_minute == pytest.approx(fluent.words_per_minute, rel=0.03)
    assert paused.speaking_seconds == pytest.approx(fluent.speaking_seconds, abs=0.05)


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


def test_so_starts_a_sentence_at_a_segment_boundary() -> None:
    words = spoken("that is the deal so what now")
    segments = [Segment(start=0.0, end=1.15), Segment(start=words[4].start, end=2.05)]
    assert count_fillers(words) == {}
    assert count_fillers(words, segments) == {"so": 1}


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Um, uh, erm, umm.", {"um": 2, "uh": 1, "erm": 1}),
        ("It basically actually literally works", {"basically": 1, "actually": 1, "literally": 1}),
        ("I mean it works you know", {"i mean": 1, "you know": 1}),
        ("It is kind of slow and sort of pricey", {"kind of": 1, "sort of": 1}),
        ("What kind of tool and which sort of plan", {}),
        ("it was like , really fast", {"like": 1}),
        ("so like we start", {"so": 1, "like": 1}),
        ("like I said it works", {"like": 1}),
        ("it was like really fast", {}),
        ("companies like yours use it", {}),
        ("it is like a CRM", {}),
        ("customers like Acme save time", {}),
        ("I like it and would like more it looks like rain", {}),
        ("Do you know your churn rate", {}),
        ("did you know that we ship daily", {}),
        ("you know what I think", {}),
        ("what I mean is simple", {}),
        ("I\N{RIGHT SINGLE QUOTATION MARK}d like a demo", {}),
        ("we can do it and so we will", {}),
        ("So we start", {"so": 1}),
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
