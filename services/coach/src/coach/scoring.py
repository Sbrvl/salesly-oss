"""Deterministic scoring. The model grades criteria; it never produces the number."""

import math
from collections.abc import Sequence

from coach.domain import CriterionResult, Level

RED_FLAG_PENALTY = 10
MAX_RED_FLAG_PENALTY = 30


def is_supported(level: Level, evidence_count: int) -> bool:
    """A level above Missing must be backed by at least one verified quote."""
    return level == Level.MISSING or evidence_count > 0


def effective_level(criterion: CriterionResult) -> Level:
    """Unsupported claims count as Missing."""
    return criterion.level if criterion.supported else Level.MISSING


def compute_score(criteria: Sequence[CriterionResult], red_flag_hits: int) -> int:
    total_weight = sum(criterion.weight for criterion in criteria)
    earned = sum(c.weight * effective_level(c) / Level.STRONG for c in criteria)
    base = math.floor(100 * earned / total_weight + 0.5)
    penalty = min(RED_FLAG_PENALTY * red_flag_hits, MAX_RED_FLAG_PENALTY)
    return max(0, min(100, base - penalty))
