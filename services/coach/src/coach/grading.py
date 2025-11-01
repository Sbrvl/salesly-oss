"""What the models return, and the pure step that turns grades into verified results."""

from collections.abc import Mapping, Sequence

from pydantic import BaseModel, Field

from coach.domain import CriterionResult, Level, RedFlagHit, Rubric
from coach.evidence import verify_quotes
from coach.scoring import is_supported

UNGRADED_RATIONALE = "The grader returned no grade for this criterion."
MAX_FOLLOW_UPS = 3


class CriterionGrade(BaseModel):
    criterion_id: str
    level: Level = Field(description="0 Missing, 1 Developing, 2 Solid, 3 Strong")
    quotes: list[str] = Field(description="Verbatim excerpts of the answer that justify the level")
    rationale: str = Field(description="One or two sentences explaining the level")


class RedFlagFinding(BaseModel):
    red_flag_id: str
    quotes: list[str] = Field(description="Verbatim excerpts of the answer that show the red flag")


class GradeReport(BaseModel):
    criteria: list[CriterionGrade]
    red_flags: list[RedFlagFinding]


class FollowUpSet(BaseModel):
    questions: list[str] = Field(description="Two or three questions, in the asker's voice")


def grades_by_criterion(report: GradeReport, rubric: Rubric) -> dict[str, CriterionGrade]:
    """Index grades by criterion, ignoring ids the rubric does not define."""
    known = {criterion.id for criterion in rubric.criteria}
    return {grade.criterion_id: grade for grade in report.criteria if grade.criterion_id in known}


def verify_criteria(
    grades: Mapping[str, CriterionGrade], rubric: Rubric, answer: str
) -> list[CriterionResult]:
    results = []
    for criterion in rubric.criteria:
        grade = grades.get(criterion.id)
        claimed = grade.level if grade else Level.MISSING
        evidence = verify_quotes(grade.quotes, answer) if grade else []
        supported = is_supported(claimed, len(evidence))
        results.append(
            CriterionResult(
                id=criterion.id,
                label=criterion.label,
                weight=criterion.weight,
                level=claimed if supported else Level.MISSING,
                evidence=evidence,
                rationale=grade.rationale if grade else UNGRADED_RATIONALE,
                supported=supported,
            )
        )
    return results


def verify_red_flags(
    findings: Sequence[RedFlagFinding], rubric: Rubric, answer: str
) -> list[RedFlagHit]:
    """A red flag counts only once, and only with a verified quote."""
    quotes: dict[str, list[str]] = {}
    for finding in findings:
        quotes.setdefault(finding.red_flag_id, []).extend(finding.quotes)
    hits = []
    for red_flag in rubric.red_flags:
        evidence = verify_quotes(quotes.get(red_flag.id, []), answer)
        if evidence:
            hits.append(RedFlagHit(id=red_flag.id, label=red_flag.label, evidence=evidence))
    return hits


def unsupported_ids(criteria: Sequence[CriterionResult]) -> list[str]:
    return [criterion.id for criterion in criteria if not criterion.supported]


def weakest(criteria: Sequence[CriterionResult], count: int = 2) -> list[CriterionResult]:
    """Lowest level first; heavier criteria first among equals."""
    return sorted(criteria, key=lambda c: (c.level, -c.weight))[:count]


def clean_follow_ups(follow_ups: FollowUpSet) -> list[str]:
    return [q.strip() for q in follow_ups.questions if q.strip()][:MAX_FOLLOW_UPS]
