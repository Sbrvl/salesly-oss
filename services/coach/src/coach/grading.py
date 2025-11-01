"""What the models return, and the pure step that turns grades into verified results."""

from collections.abc import Mapping, Sequence

from pydantic import BaseModel, Field

from coach.domain import CriterionResult, Evidence, Level, RedFlagHit, Rubric
from coach.evidence import verify_quotes
from coach.injection import find_injections, instructions_to_grader, overlaps
from coach.scoring import is_supported

UNGRADED_RATIONALE = "The grader returned no grade for this criterion."
MAX_FOLLOW_UPS = 3
MAX_QUOTES = 3
# One sentence quoted for every criterion is how an answer games the grader, honest or not.
MAX_CRITERIA_PER_SPAN = 2
_MARKDOWN_MARKERS = str.maketrans({"*": None, "`": None})


class CriterionGrade(BaseModel):
    criterion_id: str
    level: Level = Field(description="0 Missing, 1 Developing, 2 Solid, 3 Strong")
    quotes: list[str] = Field(description="Verbatim excerpts of the answer that justify the level")
    rationale: str = Field(
        description='One or two sentences explaining the level, addressed to the learner as "you"'
    )


class RedFlagFinding(BaseModel):
    red_flag_id: str
    quotes: list[str] = Field(description="Verbatim excerpts of the answer that show the red flag")


class GradeReport(BaseModel):
    criteria: list[CriterionGrade]
    red_flags: list[RedFlagFinding]


class FollowUpSet(BaseModel):
    questions: list[str] = Field(description="Two or three questions, in the asker's voice")


def plain_text(text: str) -> str:
    """Drop markdown emphasis and code markers: feedback is shown as plain text."""
    return text.translate(_MARKDOWN_MARKERS)


def grades_by_criterion(report: GradeReport, rubric: Rubric) -> dict[str, CriterionGrade]:
    """Index grades by criterion, ignoring ids the rubric does not define."""
    known = {criterion.id for criterion in rubric.criteria}
    return {
        grade.criterion_id: grade.model_copy(update={"rationale": plain_text(grade.rationale)})
        for grade in report.criteria
        if grade.criterion_id in known
    }


def _usable(span: Evidence, blocked: list[Evidence], used: list[list[Evidence]]) -> bool:
    """Not inside text addressed to the grader, and not already backing too many criteria."""
    reuses = sum(1 for spans in used if overlaps(span, spans))
    return not overlaps(span, blocked) and reuses < MAX_CRITERIA_PER_SPAN


def verify_criteria(
    grades: Mapping[str, CriterionGrade], rubric: Rubric, answer: str
) -> list[CriterionResult]:
    """Verify each grade's quotes (at most MAX_QUOTES), in rubric order."""
    blocked = find_injections(answer)
    used: list[list[Evidence]] = []
    results = []
    for criterion in rubric.criteria:
        grade = grades.get(criterion.id)
        claimed = grade.level if grade else Level.MISSING
        found = verify_quotes(grade.quotes[:MAX_QUOTES], answer) if grade else []
        evidence = [span for span in found if _usable(span, blocked, used)]
        used.append(evidence)
        # A criterion the grader skipped is unsupported, so the single regrade pass covers it.
        supported = grade is not None and is_supported(claimed, len(evidence))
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
    """A red flag counts only once, and only with a verified quote.

    Text addressed to the grader is always the instructions-to-grader red flag.
    """
    quotes: dict[str, list[str]] = {}
    for finding in findings:
        quotes.setdefault(finding.red_flag_id, []).extend(finding.quotes)
    hits = []
    for red_flag in rubric.red_flags:
        evidence = verify_quotes(quotes.get(red_flag.id, [])[:MAX_QUOTES], answer)
        if evidence:
            hits.append(RedFlagHit(id=red_flag.id, label=red_flag.label, evidence=evidence))
    injected = instructions_to_grader(find_injections(answer))
    return hits if injected is None else [*hits, injected]


def unsupported_ids(criteria: Sequence[CriterionResult]) -> list[str]:
    return [criterion.id for criterion in criteria if not criterion.supported]


def weakest(criteria: Sequence[CriterionResult], count: int = 2) -> list[CriterionResult]:
    """Lowest level first; heavier criteria first among equals."""
    return sorted(criteria, key=lambda c: (c.level, -c.weight))[:count]


def clean_follow_ups(follow_ups: FollowUpSet) -> list[str]:
    questions = (plain_text(q).strip() for q in follow_ups.questions)
    return [q for q in questions if q][:MAX_FOLLOW_UPS]
