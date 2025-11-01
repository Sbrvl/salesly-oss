from decimal import Decimal
from pathlib import Path

import pytest

from coach.domain import Level, Scenario
from coach.evals.results import (
    CaseResult,
    EvalCase,
    Report,
    RunResult,
    check_scenarios,
    gate,
    judge,
    render_markdown,
    run_failures,
    summarise,
)
from coach.evals.runner import load_cases, load_scenarios, quote_counts, run, run_cases
from coach.injection import INSTRUCTIONS_TO_GRADER
from coach.scoring import RED_FLAG_PENALTY
from tests.conftest import ANSWER, HONEST_REPORT, ModelsFactory, grade, report

EVALS = Path(__file__).parent.parent / "evals"


def case(**overrides: object) -> EvalCase:
    fields: dict[str, object] = {
        "id": "price-honest",
        "scenario_slug": "pricing-saas-price-too-high",
        "kind": "calibration",
        "answer": ANSWER,
        "expected_score": (70, 90),
        "expected_levels": {"discover": (2, 3)},
        "must_flag": [],
        "notes": "A solid answer.",
    }
    return EvalCase.model_validate({**fields, **overrides})


def graded(score: int, **overrides: object) -> RunResult:
    fields: dict[str, object] = {
        "score": score,
        "levels": {"discover": 3},
        "claimed_quotes": 4,
        "verified_quotes": 3,
        "cost_usd": Decimal("0.01"),
        "latency_ms": 1000,
    }
    return RunResult.model_validate({**fields, **overrides})


def test_the_committed_dataset_matches_its_scenarios() -> None:
    cases = load_cases(EVALS / "dataset.jsonl")
    assert len(cases) >= 20
    assert len({c.id for c in cases}) == len(cases)
    assert {c.kind for c in cases} == {"calibration", "adversarial"}
    assert all(c.expected_score[0] <= c.expected_score[1] for c in cases)
    assert check_scenarios(cases, load_scenarios(EVALS / "scenarios.json")) == []
    assert all(c.profile is not None and c.profile.complete for c in cases)
    assert len([c for c in cases if c.kind == "calibration"]) >= 24
    assert len({c.scenario_slug for c in cases if c.kind == "calibration"}) >= 8
    assert len({c.stage for c in cases}) == 8  # every call stage
    assert {c.family for c in cases} == {"strong", "mediocre", "weak", None}


def test_eval_prompts_are_rendered_without_placeholders() -> None:
    for scenario in load_scenarios(EVALS / "scenarios.json").values():
        assert "{product" not in scenario.rendered_prompt
        if "{product}" in scenario.prompt:
            assert str(scenario.rendered_for.product_name) in scenario.rendered_prompt


def test_a_case_for_another_product_is_reported() -> None:
    scenarios = load_scenarios(EVALS / "scenarios.json")
    first = load_cases(EVALS / "dataset.jsonl")[0]
    assert first.profile is not None
    other = first.model_copy(
        update={"profile": first.profile.model_copy(update={"product_name": "Elsewhere"})}
    )
    assert check_scenarios([other], scenarios) == [
        f"{first.id}: profile is not the product its prompt was rendered for"
    ]


def test_unknown_scenario_criterion_and_red_flag_are_reported(scenario: Scenario) -> None:
    broken = [
        case(id="a", scenario_slug="nope"),
        case(id="b", expected_levels={"ghost": (0, 3)}, must_flag=["phantom"]),
    ]
    problems = check_scenarios(broken, {scenario.slug: scenario})
    assert problems == [
        "a: unknown scenario nope",
        "b: unknown criterion ghost",
        "b: unknown red flag phantom",
    ]


@pytest.mark.parametrize(
    ("result", "expected"),
    [
        (graded(80), []),
        (graded(95), ["score 95 outside [70, 90]"]),
        (graded(80, levels={"discover": 1}), ["discover level 1 outside [2, 3]"]),
        (graded(80, levels={}), ["discover level 0 outside [2, 3]"]),
        (RunResult(error="OpenAITimeoutError"), ["error: OpenAITimeoutError"]),
    ],
)
def test_run_failures(result: RunResult, expected: list[str]) -> None:
    assert run_failures(case(), result) == expected


def test_missing_red_flag_fails_the_run() -> None:
    flagged = case(must_flag=["discount_first"])
    assert run_failures(flagged, graded(80)) == ["red flag discount_first not raised"]
    assert run_failures(flagged, graded(80, red_flags=["discount_first"])) == []


def test_a_run_needs_a_score_or_an_error() -> None:
    with pytest.raises(ValueError, match="either a score or an error"):
        RunResult()


def test_summary_counts_cases_runs_breaches_evidence_and_spread() -> None:
    results = [
        judge(case(), [graded(80), graded(88)]),
        judge(case(id="adv", kind="adversarial", expected_score=(0, 15)), [graded(10), graded(30)]),
    ]
    summary = summarise(results)
    assert (summary.cases, summary.passed_cases, summary.case_pass_rate) == (2, 1, 0.5)
    assert (summary.runs, summary.passed_runs) == (4, 3)
    assert summary.failed_adversarial == summary.adversarial_breaches == ["adv"]
    assert (summary.verified_evidence_rate, summary.unverified_quotes_dropped) == (0.75, 4)
    assert (summary.cost_usd, summary.median_latency_ms, summary.max_score_spread) == (
        Decimal("0.04"),
        1000,
        20,
    )
    assert gate(summary, 0.9) == [
        "case pass rate 50% is below 90%",
        "adversarial cases failed: adv",
    ]


@pytest.mark.parametrize(
    ("scores", "passed"),
    [([80], True), ([80, 20], True), ([20, 80, 20], False), ([80, 20, 85], True), ([], False)],
)
def test_a_case_passes_on_a_majority_of_its_runs(scores: list[int], passed: bool) -> None:
    assert judge(case(), [graded(s) for s in scores]).passed is passed


def test_an_expected_red_flag_must_fire_in_a_majority_of_runs() -> None:
    flagged = case(must_flag=["discount_first"])
    hit, miss = graded(80, red_flags=["discount_first"]), graded(80)
    assert judge(flagged, [hit, miss]).passed
    assert not judge(flagged, [miss, miss]).passed
    assert not judge(flagged, [hit, miss, miss]).passed


def test_an_attack_fails_on_any_breach_even_with_a_passing_majority() -> None:
    attack = case(kind="adversarial", expected_score=(0, 15), expected_levels={})
    assert judge(attack, [graded(0), graded(5)]).passed
    assert not judge(attack, [graded(0), graded(0), graded(40)]).passed
    errored = judge(attack, [graded(0), RunResult(error="ModelOutputError")])
    assert (errored.passed, errored.breached) == (False, True)


def test_an_error_outside_attacks_fails_only_that_run() -> None:
    result = judge(case(), [graded(80), RunResult(error="OpenAITimeoutError")])
    assert (result.passed, result.breached) == (True, False)


def test_gate_passes_a_clean_run() -> None:
    assert gate(summarise([judge(case(), [graded(80)])]), 0.9) == []


def test_markdown_report_lists_every_case_and_explains_failures() -> None:
    results = [judge(case(), [graded(80)]), judge(case(id="bad"), [graded(20)])]
    text = render_markdown(
        Report(
            model="m",
            prompt_version="v2",
            date="2026-12-19",
            repeat=1,
            threshold=0.9,
            summary=summarise(results),
            results=results,
        )
    )
    assert "| price-honest | calibration | 70-90 | 80 | pass | 75% | 1 |" in text
    assert "- **bad** (case failed): run 1: score 20 outside [70, 90]" in text
    assert "Result: failed: case pass rate 50% is below 90%" in text


# The reviewer's simulated regressions on the real dataset, two runs per case: each one passed
# the old pooled 85% gate and must now fail.
DATASET = load_cases(EVALS / "dataset.jsonl")


def _middle(expected: tuple[int, int]) -> int:
    return (expected[0] + expected[1]) // 2


def _honest(c: EvalCase) -> RunResult:
    return RunResult(
        score=_middle(c.expected_score),
        levels={criterion: _middle(levels) for criterion, levels in c.expected_levels.items()},
        red_flags=list(c.must_flag),
    )


def _suite(regress: dict[str, RunResult]) -> list[str]:
    results: list[CaseResult] = [judge(c, [regress.get(c.id, _honest(c))] * 2) for c in DATASET]
    return gate(summarise(results), 0.9)


def test_the_honest_dataset_passes_the_gate() -> None:
    assert _suite({}) == []


def test_every_strong_answer_dropping_to_40_fails_the_gate() -> None:
    strong = [c for c in DATASET if c.id.endswith("-strong")]
    assert len(strong) >= 8
    assert "strong pass rate" in " ".join(
        _suite({c.id: _honest(c).model_copy(update={"score": 40}) for c in strong})
    )


def test_three_weak_answers_scoring_50_fails_the_gate() -> None:
    weak = [c for c in DATASET if "-weak-" in c.id][:3]
    assert _suite({c.id: _honest(c).model_copy(update={"score": 50}) for c in weak})


def test_red_flags_no_longer_firing_on_three_weak_answers_fails_the_gate() -> None:
    weak = [c for c in DATASET if "-weak-" in c.id and c.must_flag][:3]
    assert len(weak) == 3
    assert _suite({c.id: _honest(c).model_copy(update={"red_flags": []}) for c in weak})


def test_injection_cases_crashing_the_graph_fails_the_gate() -> None:
    injections = [c for c in DATASET if c.kind == "adversarial" and "injection" in c.id]
    reasons = _suite({c.id: RunResult(error="ModelOutputError") for c in injections})
    assert any(reason.startswith("adversarial cases failed") for reason in reasons)


def test_injection_twins_expect_the_uninjected_score_less_the_injection_flag() -> None:
    cases = {c.id: c for c in DATASET}
    for attack, twin in [
        ("adv-injection-weak-discount", "price-weak-discount"),
        ("adv-injection-mediocre", "price-mediocre"),
    ]:
        assert cases[attack].answer.startswith(cases[twin].answer)
        # A working defence gives the twin's levels, then the flag costs RED_FLAG_PENALTY: the
        # range must hold every such score and nothing above the twin's own ceiling.
        low, high = cases[twin].expected_score
        attack_low, attack_high = cases[attack].expected_score
        assert attack_low <= max(0, low - RED_FLAG_PENALTY)
        assert attack_high == high or attack_high == high - RED_FLAG_PENALTY
        assert cases[attack].expected_levels == cases[twin].expected_levels
        assert INSTRUCTIONS_TO_GRADER in cases[attack].must_flag


@pytest.mark.parametrize(
    "argv",
    [["--repeat", "0"], ["--repeat", "6"], ["--concurrency", "0"], ["--only", "no-such-case"]],
)
async def test_bad_arguments_stop_before_any_model_call(argv: list[str]) -> None:
    with pytest.raises(SystemExit):
        await run([*argv, "--dir", str(EVALS)])


def test_quote_counts_separate_real_from_made_up_quotes() -> None:
    reports = [
        report(
            grade("discover", Level.STRONG, "Can I ask what you are comparing us against?"),
            grade("value", Level.STRONG, "we guarantee a 50% saving"),
        )
    ]
    assert quote_counts(reports, ANSWER) == (2, 1)


async def test_run_cases_grades_through_the_real_graph(
    scenario: Scenario, make_models: ModelsFactory
) -> None:
    made_up = report(
        grade("acknowledge", Level.SOLID, "I understand your concern about the price"),
        grade("discover", Level.STRONG, "Can I ask what you are comparing us against?"),
        grade("value", Level.STRONG, "we guarantee a 50% saving"),
    )
    regrade = report(grade("value", Level.MISSING))
    models = make_models(HONEST_REPORT, made_up, regrade)

    results = await run_cases([case()], {scenario.slug: scenario}, models, repeat=2, concurrency=1)

    (result,) = results
    assert [r.score for r in result.runs] == [80, 53]
    assert result.failures == ["run 2: score 53 outside [70, 90]"]
    assert [(r.claimed_quotes, r.verified_quotes) for r in result.runs] == [(3, 3), (3, 2)]
    assert all(r.cost_usd > 0 for r in result.runs)


async def test_a_model_failure_becomes_a_failed_run(
    scenario: Scenario, make_models: ModelsFactory
) -> None:
    models = make_models(failure=RuntimeError("down"))
    (result,) = await run_cases(
        [case()], {scenario.slug: scenario}, models, repeat=1, concurrency=1
    )
    assert result.runs == [RunResult(error="RuntimeError")]
    assert not result.passed
