"""Build the tech sales scenario migration from supabase/data/tech_sales_scenarios.json.

Run from anywhere: python3 supabase/scripts/build_scenarios.py

The migration archives every scenario that is not in the data (attempts keep pointing at it, so
history stays readable) and upserts the rest, keyed on slug. Once it has been applied to a hosted
database, put later data changes in a new migration by pointing OUTPUT at a new timestamp: an
applied migration is never re-run.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections.abc import Sequence
from pathlib import Path
from typing import TypedDict

SUPABASE_DIR = Path(__file__).resolve().parents[1]
DATA = SUPABASE_DIR / "data" / "tech_sales_scenarios.json"
# 20261219150100_tech_sales_scenarios.sql holds the first version and is never re-run.
OUTPUT = SUPABASE_DIR / "migrations" / "20261219180100_tech_sales_scenarios_neutral.sql"

CALL_STAGES = (
    "opener",
    "gatekeeper",
    "discovery",
    "technical",
    "objection",
    "pricing",
    "procurement",
    "closing",
)
PRODUCT_AREAS = ("saas", "ai", "data", "security", "devtools", "cloud")
SKILLS = (
    "Earning the next 30 seconds",
    "Getting past the gatekeeper",
    "Qualifying the pain",
    "Quantifying impact",
    "Mapping the decision process",
    "Answering technical questions",
    "Handling the brush-off",
    "Handling objections",
    "Defending value on price",
    "Navigating security review",
    "Securing the next step",
    "Multi-threading the deal",
)
TEXT_FIELDS = ("situation", "prompt", "reference_answer")
# Mirrors the scenarios CHECK: the only placeholders render_scenario_text() fills.
PLACEHOLDER = re.compile(r"\{product(?:_summary)?\}")
# The learner's product is only ever {product} ({product_summary}). Describing it ("{product}, an
# HR platform") splices their product into a different one, and the rubric then grades the wrong
# product.
DESCRIBES_PRODUCT = re.compile(
    r"\{product\}\s*(?:,\s*(?:a|an|the)\b|(?:is|was)\s+(?:a|an|the)\b|[–—]|-\s)", re.I
)
NAMES_PRODUCT_TYPE = re.compile(r"\b(?:sell|sells|selling|pitch|pitches|pitching)\s+(?:a|an)\b", re.I)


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
    call_stage: str
    product_area: str
    buyer_persona: str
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


def scenario(item: dict[str, object]) -> Scenario:
    def text(key: str) -> str:
        value = item.get(key)
        if not isinstance(value, str) or not value.strip():
            raise ValueError(f"{item.get('slug')!r}: {key} must be a non-empty string")
        return value

    def one_of(key: str, allowed: Sequence[str]) -> str:
        value = text(key)
        if value not in allowed:
            raise ValueError(f"{item.get('slug')!r}: {key} {value!r} is not one of {list(allowed)}")
        return value

    difficulty = item.get("difficulty")
    if not isinstance(difficulty, int) or difficulty not in (1, 2, 3):
        raise ValueError(f"{item.get('slug')!r}: difficulty must be 1, 2 or 3")
    raw_criteria, raw_flags = item.get("criteria"), item.get("red_flags")
    if not isinstance(raw_criteria, list) or not isinstance(raw_flags, list):
        raise ValueError(f"{item.get('slug')!r}: criteria and red_flags must be lists")
    for key in TEXT_FIELDS:
        if "{" in PLACEHOLDER.sub("", text(key)) or "}" in PLACEHOLDER.sub("", text(key)):
            raise ValueError(f"{item.get('slug')!r}: {key} has a placeholder other than {{product}}")
        if DESCRIBES_PRODUCT.search(text(key)):
            raise ValueError(f"{item.get('slug')!r}: {key} describes {{product}}; use {{product_summary}}")
    situation = text("situation")
    if "{product}" not in situation or "{product_summary}" not in situation:
        raise ValueError(f"{item.get('slug')!r}: situation needs {{product}} and {{product_summary}}")
    if NAMES_PRODUCT_TYPE.search(situation):
        raise ValueError(f"{item.get('slug')!r}: situation names a product type the learner did not give")
    return {
        "slug": text("slug"),
        "kind": "sales",
        "title": text("title"),
        "call_stage": one_of("call_stage", CALL_STAGES),
        "product_area": one_of("product_area", PRODUCT_AREAS),
        "buyer_persona": text("buyer_persona"),
        "topic": text("topic"),
        "skill": one_of("skill", SKILLS),
        "difficulty": difficulty,
        "situation": text("situation"),
        "prompt": text("prompt"),
        "rubric": rubric(
            [criterion(c["label"], c["description"], c["weight"]) for c in raw_criteria],
            [red_flag(label) for label in raw_flags],
        ),
        "reference_answer": text("reference_answer"),
    }


def load_scenarios(path: Path = DATA) -> list[Scenario]:
    with path.open(encoding="utf-8") as f:
        scenarios = [scenario(item) for item in json.load(f)]
    slugs = [s["slug"] for s in scenarios]
    duplicates = sorted({slug for slug in slugs if slugs.count(slug) > 1})
    if duplicates:
        raise ValueError(f"duplicate slugs: {duplicates}")
    return scenarios


def sql_literal(value: str | int) -> str:
    if isinstance(value, int):
        return str(value)
    return "'" + value.replace("'", "''") + "'"


COLUMNS = (
    "slug",
    "kind",
    "title",
    "call_stage",
    "product_area",
    "buyer_persona",
    "topic",
    "skill",
    "difficulty",
    "situation",
    "prompt",
    "rubric",
    "reference_answer",
)


def sql_row(s: Scenario) -> str:
    values = []
    for column in COLUMNS:
        if column == "kind":
            values.append(f"{sql_literal(s['kind'])}::public.scenario_kind")
        elif column == "rubric":
            values.append(f"{sql_literal(json.dumps(s['rubric'], ensure_ascii=False))}::jsonb")
        else:
            values.append(sql_literal(s[column]))  # type: ignore[literal-required]
    return "  (" + ", ".join(values) + ")"


def render_migration(scenarios: Sequence[Scenario]) -> str:
    slugs = ", ".join(sql_literal(s["slug"]) for s in scenarios)
    rows = ",\n".join(sql_row(s) for s in scenarios)
    updates = "\n".join(f"  {c} = excluded.{c}," for c in COLUMNS if c != "slug")
    return f"""-- Generated by supabase/scripts/build_scenarios.py from supabase/data. Do not edit by hand.

-- Archive, never delete, every scenario that is not in the data (D21): attempts and evaluations
-- keep pointing at it, so history stays readable, but practice no longer offers it.
update public.scenarios set archived_at = now()
where archived_at is null and slug <> all (array[{slugs}]);

insert into public.scenarios
  ({", ".join(COLUMNS)})
values
{rows}
on conflict (slug) do update set
{updates}
  archived_at = null,
  -- Evaluations record the rubric version they were graded against.
  rubric_version = scenarios.rubric_version + (scenarios.rubric is distinct from excluded.rubric)::integer,
  -- A stale embedding would retrieve the wrong scenario; the coach re-embeds rows where it is null.
  embedding = case
    when (scenarios.title, scenarios.situation, scenarios.prompt, scenarios.reference_answer)
      is not distinct from (excluded.title, excluded.situation, excluded.prompt, excluded.reference_answer)
    then scenarios.embedding
  end;

-- Retired moments: an archived scenario no longer counts in a round, so a round whose remaining
-- moments were all archived is complete. Same rule as public.settle_round, inlined so this
-- migration does not depend on a later one (docs/architecture.md, "Choosing scenarios").
update public.practice_rounds r set completed_at = now()
where r.completed_at is null
  and not exists (
    select 1 from unnest(r.scenario_ids) as moment(id)
    join public.scenarios s on s.id = moment.id and s.archived_at is null
    where not exists (
      select 1 from public.attempts a
      where a.round_id = r.id and a.scenario_id = moment.id and a.status = 'evaluated'
    )
  );
"""


def main() -> None:
    scenarios = load_scenarios()
    OUTPUT.write_text(render_migration(scenarios), encoding="utf-8")
    print(f"wrote {len(scenarios)} scenarios to {OUTPUT.relative_to(SUPABASE_DIR.parent)}")


if __name__ == "__main__":
    main()
