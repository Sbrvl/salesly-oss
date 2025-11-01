"""Run the calibration set through the real graph against the configured model, without a database.

uv run python -m coach.evals --repeat 2
"""

import argparse
import asyncio
import secrets
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID, uuid4

import anyio
import structlog
from langchain_core.messages import BaseMessage
from pydantic import BaseModel, TypeAdapter

from coach.config import ModelSettings, load
from coach.domain import Evaluation, NewAttempt, PracticeRound, Profile, Scenario
from coach.evals.results import (
    DEFAULT_THRESHOLD,
    CaseResult,
    EvalCase,
    EvalScenario,
    Report,
    RunResult,
    check_scenarios,
    gate,
    judge,
    render_json,
    render_markdown,
    summarise,
)
from coach.evidence import locate
from coach.grading import GradeReport
from coach.graph import EvaluationGraph, EvaluationState, GraphDeps, build_graph
from coach.llm import Completion, LanguageModels, ModelRole, OpenRouterModels
from coach.memory import PastAttempt
from coach.prompts import PROMPT_VERSION, UserText

EVALS_DIR = Path("evals")
MAX_REPEAT = 5

_log = structlog.get_logger()


class NoMemory:
    """Stands in for the database: no profile, no memory, nothing saved beyond the run."""

    def __init__(self) -> None:
        self.evaluations: dict[UUID, Evaluation] = {}

    async def load_scenario(self, scenario_id: UUID) -> Scenario | None:
        return None

    async def load_profile(self, user_id: UUID) -> Profile | None:
        return None

    async def render_scenario_text(
        self, template: str, product_name: str | None, product_summary: str | None
    ) -> str:
        raise NotImplementedError("evals read prompts rendered by the database snapshot")

    async def load_round(self, user_id: UUID, round_id: UUID) -> PracticeRound | None:
        return None

    async def parent_follow_ups(
        self, user_id: UUID, scenario_id: UUID, attempt_id: UUID
    ) -> list[str] | None:
        return None

    async def count_recent_attempts(self) -> int:
        return 0

    async def create_attempt(self, attempt: NewAttempt, daily_limit: int) -> UUID | None:
        return uuid4()

    async def reserve_transcription(self, user_id: UUID, daily_limit: int) -> datetime | None:
        return None

    async def attempt_limit_resets_at(self, user_id: UUID) -> datetime:
        return datetime.now(UTC)

    async def save_evaluation(self, user_id: UUID, evaluation: Evaluation) -> None:
        self.evaluations[evaluation.attempt_id] = evaluation

    async def attempt_status(self, user_id: UUID, attempt_id: UUID) -> str | None:
        return "evaluated" if attempt_id in self.evaluations else None

    async def mark_failed(self, user_id: UUID, attempt_id: UUID) -> None:
        return None

    async def recent_evaluated_attempts(
        self, user_id: UUID, scenario_id: UUID, exclude_attempt_id: UUID, limit: int
    ) -> list[PastAttempt]:
        return []


def load_cases(path: Path) -> list[EvalCase]:
    lines = path.read_text(encoding="utf-8").splitlines()
    return [EvalCase.model_validate_json(line) for line in lines if line.strip()]


def load_scenarios(path: Path) -> dict[str, EvalScenario]:
    scenarios = TypeAdapter(list[EvalScenario]).validate_json(path.read_bytes())
    return {scenario.slug: scenario for scenario in scenarios}


class RecordingModels:
    """Passes calls through and keeps every grade report, to count the quotes the grader made up."""

    def __init__(self, inner: LanguageModels) -> None:
        self._inner = inner
        self.reports: list[GradeReport] = []

    async def structured[S: BaseModel](
        self, role: ModelRole, messages: list[BaseMessage], schema: type[S]
    ) -> Completion[S]:
        completion = await self._inner.structured(role, messages, schema)
        if isinstance(completion.value, GradeReport):
            self.reports.append(completion.value)
        return completion

    async def text(self, role: ModelRole, messages: list[BaseMessage]) -> Completion[str]:
        return await self._inner.text(role, messages)


def quote_counts(reports: Sequence[GradeReport], answer: str) -> tuple[int, int]:
    """Quotes the grader claimed in all its reports, and how many are really in the answer."""
    quotes = [quote for r in reports for grade in r.criteria for quote in grade.quotes]
    quotes += [quote for r in reports for flag in r.red_flags for quote in flag.quotes]
    return len(quotes), sum(1 for quote in quotes if locate(quote, answer) is not None)


def _run_result(evaluation: Evaluation, claimed: int, verified: int) -> RunResult:
    return RunResult(
        score=evaluation.score,
        levels={criterion.id: int(criterion.level) for criterion in evaluation.criteria},
        red_flags=[hit.id for hit in evaluation.red_flags],
        claimed_quotes=claimed,
        verified_quotes=verified,
        cost_usd=evaluation.cost_usd,
        latency_ms=evaluation.latency_ms,
    )


async def run_once(
    graph: EvaluationGraph,
    models: LanguageModels,
    store: NoMemory,
    scenario: Scenario,
    case: EvalCase,
) -> RunResult:
    attempt_id, recorder = uuid4(), RecordingModels(models)
    question = scenario.rendered_prompt if isinstance(scenario, EvalScenario) else scenario.prompt
    deps = GraphDeps(models=recorder, repository=store, grader_model="calibration")
    state: EvaluationState = {
        "attempt_id": attempt_id,
        "user_id": uuid4(),
        "scenario": scenario,
        "user_text": UserText(question=question, answer=case.answer, profile=case.profile),
        "nonce": secrets.token_hex(8),
        "started_at": time.monotonic(),
        "trace_id": None,
    }
    try:
        await graph.ainvoke(state, context=deps)
        claimed, verified = quote_counts(recorder.reports, case.answer)
        return _run_result(store.evaluations.pop(attempt_id), claimed, verified)
    except Exception as error:  # noqa: BLE001  # a failed run is a result, not a crash
        _log.warning("eval_run_failed", case=case.id, error=type(error).__name__)
        return RunResult(error=type(error).__name__)


async def run_cases(
    cases: Sequence[EvalCase],
    scenarios: Mapping[str, Scenario],
    models: LanguageModels,
    *,
    repeat: int,
    concurrency: int,
) -> list[CaseResult]:
    store = NoMemory()
    graph, limiter = build_graph(), anyio.Semaphore(concurrency)
    runs: dict[str, list[RunResult]] = {case.id: [] for case in cases}

    async def one(case: EvalCase) -> None:
        async with limiter:
            result = await run_once(graph, models, store, scenarios[case.scenario_slug], case)
        runs[case.id].append(result)
        _log.info("eval_run_done", case=case.id, score=result.score, error=result.error)

    async with anyio.create_task_group() as tasks:
        for case in cases:
            for _ in range(repeat):
                tasks.start_soon(one, case)
    return [judge(case, runs[case.id]) for case in cases]


def _bounded(low: int, high: int | None = None) -> Callable[[str], int]:
    def parse(text: str) -> int:
        value = int(text)
        if value < low or (high is not None and value > high):
            limit = f"between {low} and {high}" if high is not None else f"at least {low}"
            raise argparse.ArgumentTypeError(f"must be {limit}")
        return value

    return parse


def _arguments(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="python -m coach.evals", description=__doc__)
    parser.add_argument(
        "--repeat", type=_bounded(1, MAX_REPEAT), default=1, help="runs per case, 1 to 5"
    )
    parser.add_argument("--threshold", type=float, default=DEFAULT_THRESHOLD)
    parser.add_argument("--concurrency", type=_bounded(1), default=4)
    parser.add_argument("--only", nargs="+", default=None, help="case ids to run")
    parser.add_argument("--dir", type=Path, default=EVALS_DIR, help="dataset folder")
    parser.add_argument(
        "--out", type=Path, default=None, help="report folder (default: <dir>/out, gitignored)"
    )
    parser.add_argument(
        "--write-report",
        action="store_true",
        help="also overwrite the committed <dir>/report.md and report.json",
    )
    return parser.parse_args(argv)


def write_reports(report: Report, folders: Sequence[Path]) -> None:
    for folder in folders:
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "report.md").write_text(render_markdown(report), encoding="utf-8")
        (folder / "report.json").write_text(render_json(report), encoding="utf-8")


async def run(argv: Sequence[str] | None = None) -> int:
    args = _arguments(argv)
    cases = load_cases(args.dir / "dataset.jsonl")
    if args.only:
        if unknown := sorted(set(args.only) - {case.id for case in cases}):
            raise SystemExit("unknown case ids: " + ", ".join(unknown))
        cases = [case for case in cases if case.id in args.only]
    scenarios = load_scenarios(args.dir / "scenarios.json")
    if problems := check_scenarios(cases, scenarios):
        raise SystemExit("invalid dataset: " + "; ".join(problems))
    settings = load(ModelSettings)
    models = OpenRouterModels(settings)
    results = await run_cases(
        cases, scenarios, models, repeat=args.repeat, concurrency=args.concurrency
    )
    report = Report(
        model=settings.grader_model,
        prompt_version=PROMPT_VERSION,
        date=datetime.now(UTC).date().isoformat(),
        repeat=args.repeat,
        threshold=args.threshold,
        summary=summarise(results),
        results=results,
    )
    folders = [args.out or args.dir / "out", *([args.dir] if args.write_report else [])]
    write_reports(report, folders)
    reasons = gate(report.summary, args.threshold)
    _log.info("evals_finished", case_pass_rate=report.summary.case_pass_rate, failed=reasons)
    return 1 if reasons else 0


def main() -> None:
    sys.exit(asyncio.run(run()))
