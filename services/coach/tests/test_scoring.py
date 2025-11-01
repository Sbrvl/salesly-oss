import pytest

from coach.domain import CriterionResult, Evidence, Level
from coach.scoring import compute_score, is_supported

QUOTE = Evidence(quote="a quote", start=0, end=7)


def result(level: Level, weight: float = 1, *, supported: bool = True) -> CriterionResult:
    return CriterionResult(
        id=f"c{weight}{level}",
        label="label",
        weight=weight,
        level=level,
        evidence=[QUOTE] if supported else [],
        rationale="",
        supported=supported,
    )


def test_all_strong_is_100_and_all_missing_is_0() -> None:
    assert compute_score([result(Level.STRONG), result(Level.STRONG, 3)], 0) == 100
    assert compute_score([result(Level.MISSING), result(Level.MISSING, 3)], 0) == 0


def test_weighted_mean_of_levels() -> None:
    criteria = [result(Level.SOLID, 1), result(Level.STRONG, 2), result(Level.SOLID, 2)]
    assert compute_score(criteria, 0) == 80  # (2 + 6 + 4) / (3 * 5)


def test_rounds_half_up() -> None:
    assert compute_score([result(Level.STRONG, 5), result(Level.MISSING, 3)], 0) == 63  # 62.5


def test_unsupported_criterion_counts_as_missing() -> None:
    criteria = [result(Level.STRONG), result(Level.STRONG, supported=False)]
    assert compute_score(criteria, 0) == 50


@pytest.mark.parametrize(("hits", "expected"), [(0, 100), (1, 90), (3, 70), (5, 70)])
def test_red_flag_penalty_is_capped_at_30(hits: int, expected: int) -> None:
    assert compute_score([result(Level.STRONG)], hits) == expected


def test_score_never_goes_below_zero() -> None:
    assert compute_score([result(Level.DEVELOPING, 1), result(Level.MISSING, 9)], 3) == 0


def test_support_requires_evidence_above_missing() -> None:
    assert is_supported(Level.MISSING, 0)
    assert is_supported(Level.DEVELOPING, 1)
    assert not is_supported(Level.DEVELOPING, 0)
