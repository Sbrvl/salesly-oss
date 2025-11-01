"""Build the scenario seed migration from supabase/data.

Run from anywhere: python3 supabase/scripts/build_scenarios.py

The migration is an idempotent upsert keyed on slug. Once it has been applied to a hosted
database, put later data changes in a new migration by pointing OUTPUT at a new timestamp:
an applied migration is never re-run.
"""

from __future__ import annotations

import csv
import json
import re
import unicodedata
from collections.abc import Iterable
from pathlib import Path
from typing import TypedDict

SUPABASE_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = SUPABASE_DIR / "data"
OUTPUT = SUPABASE_DIR / "migrations" / "20261219112305_seed_scenarios.sql"

DIFFICULTY = {"Easy": 1, "Medium": 2, "Hard": 3}
MUST_COVER_WEIGHT = 2
GOOD_TO_COVER_WEIGHT = 1


class Criterion(TypedDict):
    id: str
    label: str
    description: str
    weight: int


class RedFlag(TypedDict):
    id: str
    label: str


class Rubric(TypedDict):
    criteria: list[Criterion]
    red_flags: list[RedFlag]


class Scenario(TypedDict):
    slug: str
    kind: str
    title: str
    topic: str
    skill: str
    difficulty: int
    situation: str
    prompt: str
    rubric: Rubric
    reference_answer: str


def slugify(text: str) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")


def criterion(label: str, description: str, weight: int) -> Criterion:
    if not 1 <= weight <= 3:
        raise ValueError(f"criterion {label!r}: weight must be 1 to 3, got {weight}")
    return {"id": slugify(label), "label": label, "description": description, "weight": weight}


def red_flag(label: str) -> RedFlag:
    return {"id": slugify(label), "label": label}


def rubric(criteria: list[Criterion], red_flags: list[RedFlag]) -> Rubric:
    for kind, ids in (("criterion", [c["id"] for c in criteria]), ("red flag", [f["id"] for f in red_flags])):
        if len(ids) != len(set(ids)):
            raise ValueError(f"duplicate {kind} id in {ids}")
    if not criteria:
        raise ValueError("a rubric needs at least one criterion")
    return {"criteria": criteria, "red_flags": red_flags}


def split_labels(cell: str) -> list[str]:
    return [label.strip() for label in cell.split("|") if label.strip()]


def sales_criterion(label: str, weight: int) -> Criterion:
    # The source data has labels only; they are imperatives, so this reads as an expectation.
    return criterion(label, f"The answer should {label[0].lower()}{label[1:]}.", weight)


def sales_scenario(row: dict[str, str]) -> Scenario:
    if row["difficulty"] not in DIFFICULTY:
        raise ValueError(f"{row['title']!r}: unknown difficulty {row['difficulty']!r}")
    criteria = [sales_criterion(label, MUST_COVER_WEIGHT) for label in split_labels(row["must_cover"])]
    criteria += [sales_criterion(label, GOOD_TO_COVER_WEIGHT) for label in split_labels(row["good_to_cover"])]
    return {
        "slug": f"sales-{slugify(row['title'])}",
        "kind": "sales",
        "title": row["title"],
        "topic": row["topic"],
        "skill": row["skill"],
        "difficulty": DIFFICULTY[row["difficulty"]],
        "situation": row["situation"],
        "prompt": row["prompt"],
        "rubric": rubric(criteria, [red_flag(label) for label in split_labels(row["red_flags"])]),
        "reference_answer": row["reference_answer"],
    }


def interview_scenario(item: dict[str, object]) -> Scenario:
    def text(key: str) -> str:
        value = item[key]
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{item.get('slug')!r}: {key} must be a non-empty string")
        return value

    difficulty = item["difficulty"]
    if not isinstance(difficulty, int) or difficulty not in DIFFICULTY.values():
        raise ValueError(f"{item.get('slug')!r}: difficulty must be 1, 2 or 3")
    raw_criteria = item["criteria"]
    raw_flags = item["red_flags"]
    if not isinstance(raw_criteria, list) or not isinstance(raw_flags, list):
        raise ValueError(f"{item.get('slug')!r}: criteria and red_flags must be lists")
    return {
        "slug": text("slug"),
        "kind": "interview",
        "title": text("title"),
        "topic": text("topic"),
        "skill": text("skill"),
        "difficulty": difficulty,
        "situation": text("situation"),
        "prompt": text("prompt"),
        "rubric": rubric(
            [criterion(c["label"], c["description"], c["weight"]) for c in raw_criteria],
            [red_flag(label) for label in raw_flags],
        ),
        "reference_answer": text("reference_answer"),
    }


def load_scenarios(data_dir: Path = DATA_DIR) -> list[Scenario]:
    with (data_dir / "sales_scenarios.csv").open(newline="", encoding="utf-8") as f:
        scenarios = [sales_scenario(row) for row in csv.DictReader(f)]
    with (data_dir / "interview_scenarios.json").open(encoding="utf-8") as f:
        scenarios += [interview_scenario(item) for item in json.load(f)]
    slugs = [s["slug"] for s in scenarios]
    duplicates = sorted({slug for slug in slugs if slugs.count(slug) > 1})
    if duplicates:
        raise ValueError(f"duplicate slugs: {duplicates}")
    return scenarios


def sql_literal(value: str | int) -> str:
    if isinstance(value, int):
        return str(value)
    return "'" + value.replace("'", "''") + "'"


def sql_row(scenario: Scenario) -> str:
    rubric_json = json.dumps(scenario["rubric"], ensure_ascii=False)
    values = [
        sql_literal(scenario["slug"]),
        f"{sql_literal(scenario['kind'])}::public.scenario_kind",
        sql_literal(scenario["title"]),
        sql_literal(scenario["topic"]),
        sql_literal(scenario["skill"]),
        sql_literal(scenario["difficulty"]),
        sql_literal(scenario["situation"]),
        sql_literal(scenario["prompt"]),
        f"{sql_literal(rubric_json)}::jsonb",
        sql_literal(scenario["reference_answer"]),
    ]
    return "  (" + ", ".join(values) + ")"


def render_migration(scenarios: Iterable[Scenario]) -> str:
    rows = ",\n".join(sql_row(s) for s in scenarios)
    return f"""-- Generated by supabase/scripts/build_scenarios.py from supabase/data. Do not edit by hand.
insert into public.scenarios
  (slug, kind, title, topic, skill, difficulty, situation, prompt, rubric, reference_answer)
values
{rows}
on conflict (slug) do update set
  kind = excluded.kind,
  title = excluded.title,
  topic = excluded.topic,
  skill = excluded.skill,
  difficulty = excluded.difficulty,
  situation = excluded.situation,
  prompt = excluded.prompt,
  rubric = excluded.rubric,
  reference_answer = excluded.reference_answer,
  -- Evaluations record the rubric version they were graded against.
  rubric_version = scenarios.rubric_version + (scenarios.rubric is distinct from excluded.rubric)::integer,
  -- A stale embedding would retrieve the wrong scenario; the coach re-embeds rows where it is null.
  embedding = case
    when (scenarios.title, scenarios.situation, scenarios.prompt, scenarios.reference_answer)
      is not distinct from (excluded.title, excluded.situation, excluded.prompt, excluded.reference_answer)
    then scenarios.embedding
  end;
"""


def main() -> None:
    scenarios = load_scenarios()
    OUTPUT.write_text(render_migration(scenarios), encoding="utf-8")
    print(f"wrote {len(scenarios)} scenarios to {OUTPUT.relative_to(SUPABASE_DIR.parent)}")


if __name__ == "__main__":
    main()
