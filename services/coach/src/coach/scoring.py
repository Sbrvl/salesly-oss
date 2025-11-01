"""Deterministic scoring. The model grades criteria; it never produces the number.

Criteria reach scoring already verified: a level the grader could not back with a quote has
been lowered to Missing.
"""

import math
from collections.abc import Sequence
from fractions import Fraction

from coach.domain import CriterionResult, Level

RED_FLAG_PENALTY = 10
MAX_RED_FLAG_PENALTY = 30


def is_supported(level: Level, evidence_count: int) -> bool:
    """A level above Missing must be backed by at least one verified quote."""
    return level == Level.MISSING or evidence_count > 0


def compute_score(criteria: Sequence[CriterionResult], red_flag_hits: int) -> int:
    """Exact arithmetic on the weights as written, so a hand-computed .5 always rounds up."""
    weights = [Fraction(str(criterion.weight)) for criterion in criteria]
    earned = sum(w * c.level / Level.STRONG for w, c in zip(weights, criteria, strict=True))
    base = math.floor(100 * earned / sum(weights) + Fraction(1, 2))
    penalty = min(RED_FLAG_PENALTY * red_flag_hits, MAX_RED_FLAG_PENALTY)
    return max(0, min(100, base - penalty))
