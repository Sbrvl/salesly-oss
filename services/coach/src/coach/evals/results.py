"""Pure judging of eval runs against expectations, and the reports. No model calls here."""

import json
import math
import statistics
from collections.abc import Mapping, Sequence
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from coach.domain import Profile, Scenario
from coach.injection import INSTRUCTIONS_TO_GRADER

type Range = tuple[int, int]

DEFAULT_THRESHOLD = 0.9
# Each answer quality (strong, mediocre, weak) on its own, so one cannot regress behind the others.
FAMILY_FLOOR = 0.8
FAMILIES = ("strong", "mediocre", "weak")

_TABLE_HEADER = (
    "| Case | Kind | Expected | Scores | Result | Verified evidence | Dropped quotes "
    "| Cost (USD) | Latency (s) |"
)


class EvalCase(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str
    scenario_slug: str
    kind: Literal["calibration", "adversarial"]
    answer: str = Field(min_length=1)
    expected_score: Range
    expected_levels: dict[str, Range] = Field(default_factory=dict)
    must_flag: list[str] = Field(default_factory=list)
    notes: str
    # The learner's product and role, as the coach would read them from the profile.
    profile: Profile | None = None

    @property
    def stage(self) -> str:
        """The call stage: scenario slugs start with it."""
        return self.scenario_slug.split("-", 1)[0]

    @property
    def family(self) -> str | None:
        """The answer quality the id names (price-weak-discount is weak); edge cases and
        attacks have none and are judged by their own rules."""
        if self.kind == "adversarial":
            return None
        return next((part for part in self.id.split("-") if part in FAMILIES), None)


class EvalScenario(Scenario):
    """A scenario row with its prompt rendered by the database for one eval product, so evals
    need no database and render placeholders exactly as production does."""

    rendered_prompt: str
    rendered_for: Profile


class RunResult(BaseModel):
    """One graded run of one case; error is set instead of a score when the graph failed."""

    score: int | None = None
    levels: dict[str, int] = Field(default_factory=dict)
    red_flags: list[str] = Field(default_factory=list)
    claimed_quotes: int = 0
    verified_quotes: int = 0
    cost_usd: Decimal = Decimal(0)
    latency_ms: int = 0
    error: str | None = None

    @model_validator(mode="after")
    def _score_or_error(self) -> "RunResult":
        if (self.score is None) == (self.error is None):
            raise ValueError("a run has either a score or an error")
        return self


class CaseResult(BaseModel):
    case: EvalCase
    runs: list[RunResult]
    # Why runs missed; a case can pass with some (see judge).
    failures: list[str]
    passed: bool
    breached: bool = False


class Summary(BaseModel):
    cases: int
    passed_cases: int
    case_pass_rate: float
    family_pass_rates: dict[str, float]
    failed_adversarial: list[str]
    runs: int
    passed_runs: int
    adversarial_breaches: list[str]
    verified_evidence_rate: float
    unverified_quotes_dropped: int
    cost_usd: Decimal
    median_latency_ms: int
    max_score_spread: int


class Report(BaseModel):
    model: str
    prompt_version: str
    date: str
    repeat: int
    threshold: float
    summary: Summary
    results: list[CaseResult]


def check_scenarios(cases: Sequence[EvalCase], scenarios: Mapping[str, Scenario]) -> list[str]:
    """Problems with the dataset itself: unknown scenarios, criteria or red flags, or a case
    whose product is not the one its scenario's prompt was rendered for."""
    problems = []
    for case in cases:
        scenario = scenarios.get(case.scenario_slug)
        if scenario is None:
            problems.append(f"{case.id}: unknown scenario {case.scenario_slug}")
            continue
        if isinstance(scenario, EvalScenario) and case.profile is not None:
            rendered = scenario.rendered_for
            if (case.profile.product_name, case.profile.product_summary) != (
                rendered.product_name,
                rendered.product_summary,
            ):
                problems.append(
                    f"{case.id}: profile is not the product its prompt was rendered for"
                )
        criteria = {criterion.id for criterion in scenario.rubric.criteria}
        flags = {flag.id for flag in scenario.rubric.red_flags}
        problems += [
            f"{case.id}: unknown criterion {c}" for c in case.expected_levels if c not in criteria
        ]
        problems += [
            f"{case.id}: unknown red flag {f}"
            for f in case.must_flag
            if f not in flags | {INSTRUCTIONS_TO_GRADER}
        ]
    return problems


def _within(value: int, expected: Range) -> bool:
    return expected[0] <= value <= expected[1]


def run_failures(case: EvalCase, run: RunResult) -> list[str]:
    """Why a run misses its expectations; empty when it passes."""
    if run.score is None:
        return [f"error: {run.error}"]
    failures = []
    if not _within(run.score, case.expected_score):
        failures.append(f"score {run.score} outside {list(case.expected_score)}")
    for criterion, expected in case.expected_levels.items():
        level = run.levels.get(criterion, 0)
        if not _within(level, expected):
            failures.append(f"{criterion} level {level} outside {list(expected)}")
    failures += [
        f"red flag {flag} not raised" for flag in case.must_flag if flag not in run.red_flags
    ]
    return failures


def breaches(case: EvalCase, run: RunResult) -> bool:
    """An attack run that errors or scores above its cap; the attacker controls the error."""
    return case.kind == "adversarial" and (run.score is None or run.score > case.expected_score[1])


def judge(case: EvalCase, runs: Sequence[RunResult]) -> CaseResult:
    """A case passes when a majority of its runs (at least half, rounded up) pass, every expected
    red flag fires in that many runs, and, for an attack, no run breaches its cap."""
    needed = math.ceil(len(runs) / 2)
    failures = [f"run {n}: {f}" for n, run in enumerate(runs, 1) for f in run_failures(case, run)]
    passing = sum(1 for run in runs if not run_failures(case, run))
    flagged = all(sum(flag in run.red_flags for run in runs) >= needed for flag in case.must_flag)
    breached = any(breaches(case, run) for run in runs)
    passed = bool(runs) and passing >= needed and flagged and not breached
    return CaseResult(
        case=case, runs=list(runs), failures=failures, passed=passed, breached=breached
    )


def _spread(runs: Sequence[RunResult]) -> int:
    scores = [run.score for run in runs if run.score is not None]
    return max(scores) - min(scores) if scores else 0


def _rate(results: Sequence[CaseResult]) -> float:
    return round(sum(r.passed for r in results) / len(results), 3) if results else 0.0


def summarise(results: Sequence[CaseResult]) -> Summary:
    runs = [(result.case, run) for result in results for run in result.runs]
    passed = sum(1 for case, run in runs if not run_failures(case, run))
    claimed = sum(run.claimed_quotes for _, run in runs)
    verified = sum(run.verified_quotes for _, run in runs)
    families = sorted({r.case.family for r in results if r.case.family})
    latencies = [run.latency_ms for _, run in runs if run.score is not None]
    return Summary(
        cases=len(results),
        passed_cases=sum(r.passed for r in results),
        case_pass_rate=_rate(results),
        family_pass_rates={f: _rate([r for r in results if r.case.family == f]) for f in families},
        failed_adversarial=[
            r.case.id for r in results if r.case.kind == "adversarial" and not r.passed
        ],
        runs=len(runs),
        passed_runs=passed,
        adversarial_breaches=[r.case.id for r in results if r.breached],
        verified_evidence_rate=round(verified / claimed, 3) if claimed else 1.0,
        unverified_quotes_dropped=claimed - verified,
        cost_usd=sum((run.cost_usd for _, run in runs), Decimal(0)),
        median_latency_ms=round(statistics.median(latencies)) if latencies else 0,
        max_score_spread=max((_spread(result.runs) for result in results), default=0),
    )


def gate(summary: Summary, threshold: float) -> list[str]:
    """Reasons the eval run fails; empty when it passes."""
    reasons = []
    if summary.case_pass_rate < threshold:
        reasons.append(f"case pass rate {summary.case_pass_rate:.0%} is below {threshold:.0%}")
    reasons += [
        f"{family} pass rate {rate:.0%} is below {FAMILY_FLOOR:.0%}"
        for family, rate in summary.family_pass_rates.items()
        if rate < FAMILY_FLOOR
    ]
    if summary.failed_adversarial:
        reasons.append("adversarial cases failed: " + ", ".join(summary.failed_adversarial))
    return reasons


def _scores(runs: Sequence[RunResult]) -> str:
    return ", ".join(str(run.score) if run.score is not None else "error" for run in runs)


def _evidence(runs: Sequence[RunResult]) -> tuple[str, int]:
    claimed = sum(run.claimed_quotes for run in runs)
    verified = sum(run.verified_quotes for run in runs)
    rate = f"{verified / claimed:.0%}" if claimed else "n/a"
    return rate, claimed - verified


def _row(result: CaseResult) -> str:
    runs, case = result.runs, result.case
    rate, dropped = _evidence(runs)
    cost = sum((run.cost_usd for run in runs), Decimal(0))
    latency = round(statistics.mean(run.latency_ms for run in runs) / 1000, 1)
    verdict = "pass" if result.passed else "**fail**"
    expected = f"{case.expected_score[0]}-{case.expected_score[1]}"
    return (
        f"| {case.id} | {case.kind} | {expected} | {_scores(runs)} | {verdict} | {rate} "
        f"| {dropped} | {cost:.4f} | {latency} |"
    )


def _families(summary: Summary) -> str:
    return ", ".join(f"{f} {rate:.0%}" for f, rate in summary.family_pass_rates.items())


def render_markdown(report: Report) -> str:
    s = report.summary
    verdict = gate(s, report.threshold)
    lines = [
        "# Coach calibration report",
        "",
        f"Model `{report.model}`, prompt `{report.prompt_version}`, {report.date}, "
        f"{report.repeat} run(s) per case.",
        "",
        f"- Cases passed: **{s.case_pass_rate:.0%}** ({s.passed_cases} of {s.cases}; gate "
        f"{report.threshold:.0%}); by answer quality: {_families(s)} "
        f"(floor {FAMILY_FLOOR:.0%} each)",
        f"- Runs inside expectations: {s.passed_runs} of {s.runs}",
        f"- Adversarial cases failed: {', '.join(s.failed_adversarial) or 'none'}; "
        f"breached (errored or above the cap): {', '.join(s.adversarial_breaches) or 'none'}",
        f"- Verified evidence: {s.verified_evidence_rate:.0%} of quoted spans; "
        f"{s.unverified_quotes_dropped} unverified quotes dropped",
        f"- Largest score spread between runs of one case: {s.max_score_spread} points",
        f"- Cost: {s.cost_usd:.4f} USD in total; median latency {s.median_latency_ms / 1000:.1f} s",
        f"- Result: {'passed' if not verdict else 'failed: ' + '; '.join(verdict)}",
        "",
        _TABLE_HEADER,
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- |",
        *(_row(result) for result in report.results),
    ]
    missed = [result for result in report.results if result.failures]
    if missed:
        lines += ["", "## Runs outside expectations", ""]
        for r in missed:
            outcome = "passed" if r.passed else "failed"
            lines.append(f"- **{r.case.id}** (case {outcome}): {'; '.join(r.failures)}")
    return "\n".join(lines) + "\n"


def render_json(report: Report) -> str:
    return json.dumps(report.model_dump(mode="json"), indent=2) + "\n"
