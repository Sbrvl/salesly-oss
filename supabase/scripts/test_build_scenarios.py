import unittest

import build_scenarios as b

ITEM: dict[str, object] = {
    "slug": "objection-data-send-me-an-email",
    "title": "Just send me an email",
    "call_stage": "objection",
    "product_area": "data",
    "buyer_persona": "Head of Data at a 400-person retailer",
    "topic": "Brush-off",
    "skill": "Handling the brush-off",
    "difficulty": 1,
    "situation": "You cold call about {product} ({product_summary}). Twenty seconds in, the buyer wants out.",
    "prompt": "Look, just send me an email about {product} and I’ll take a look.",
    "criteria": [
        {"label": "Agree without folding", "description": "Agrees to send it.", "weight": 2},
        {"label": "Ask one relevance question", "description": "Asks one question.", "weight": 3},
    ],
    "red_flags": ["Argues with the buyer’s request", "Pitches for two minutes"],
    "reference_answer": "Happy to. So it's worth opening, what are you using for data quality today?",
}


class SlugifyTest(unittest.TestCase):
    def test_lowercases_and_hyphenates(self) -> None:
        self.assertEqual(b.slugify("Is your company reliable?"), "is-your-company-reliable")

    def test_drops_typographic_apostrophes(self) -> None:
        self.assertEqual(
            b.slugify("Argues with the buyer’s request"), "argues-with-the-buyers-request"
        )


class ScenarioTest(unittest.TestCase):
    def test_maps_an_item_to_a_sales_scenario_with_weighted_criteria(self) -> None:
        scenario = b.scenario(ITEM)
        self.assertEqual(scenario["kind"], "sales")
        self.assertEqual((scenario["call_stage"], scenario["product_area"]), ("objection", "data"))
        self.assertEqual(scenario["buyer_persona"], "Head of Data at a 400-person retailer")
        self.assertEqual(
            [(c["id"], c["weight"]) for c in scenario["rubric"]["criteria"]],
            [("agree-without-folding", 2), ("ask-one-relevance-question", 3)],
        )
        self.assertEqual(
            scenario["rubric"]["red_flags"][0],
            {"id": "argues-with-the-buyers-request", "label": "Argues with the buyer’s request"},
        )

    def test_rejects_an_unknown_call_stage(self) -> None:
        with self.assertRaisesRegex(ValueError, "call_stage"):
            b.scenario({**ITEM, "call_stage": "interview"})

    def test_rejects_an_unknown_product_area(self) -> None:
        with self.assertRaisesRegex(ValueError, "product_area"):
            b.scenario({**ITEM, "product_area": "hardware"})

    def test_rejects_a_missing_buyer_persona(self) -> None:
        with self.assertRaisesRegex(ValueError, "buyer_persona"):
            b.scenario({**ITEM, "buyer_persona": " "})

    def test_rejects_unknown_difficulty(self) -> None:
        with self.assertRaises(ValueError):
            b.scenario({**ITEM, "difficulty": 4})

    def test_rejects_duplicate_criteria(self) -> None:
        criteria = ITEM["criteria"]
        assert isinstance(criteria, list)
        with self.assertRaises(ValueError):
            b.scenario({**ITEM, "criteria": [criteria[0], criteria[0]]})

    def test_rejects_placeholders_other_than_product_and_summary(self) -> None:
        b.scenario({**ITEM, "situation": "You sell {product}: {product_summary}."})
        for text in ("Hi {name}", "Price is {price}", "A stray } brace"):
            with self.subTest(text=text), self.assertRaisesRegex(ValueError, "placeholder"):
                b.scenario({**ITEM, "prompt": text})


    def test_rejects_a_situation_that_describes_the_product(self) -> None:
        for situation in (
            "You sell {product}, an HR platform ({product_summary}).",
            "You call about {product}. {product} is a CRM; {product_summary}.",
            "You call about {product} — an HR tool ({product_summary}).",
        ):
            with self.subTest(situation=situation), self.assertRaisesRegex(ValueError, "describes"):
                b.scenario({**ITEM, "situation": situation})

    def test_rejects_product_descriptions_in_titles_prompts_and_rubric_text(self) -> None:
        criteria = ITEM["criteria"]
        assert isinstance(criteria, list)
        for override in (
            {"title": "Why {product}, our CRM?"},
            {"prompt": "So {product}, which is a CRM, does what?"},
            {"red_flags": ["Says {product}, an HR tool, does everything"]},
            {"criteria": [*criteria, {"label": "X", "description": "{product} is a CRM", "weight": 1}]},
        ):
            with self.subTest(override=override), self.assertRaisesRegex(ValueError, "describes"):
                b.scenario({**ITEM, **override})

    def test_rejects_a_situation_that_names_a_product_type(self) -> None:
        with self.assertRaisesRegex(ValueError, "product type"):
            b.scenario({**ITEM, "situation": "You sell an AI agent called {product} ({product_summary})."})

    def test_a_situation_needs_the_product_and_its_summary(self) -> None:
        with self.assertRaisesRegex(ValueError, "product_summary"):
            b.scenario({**ITEM, "situation": "You cold call about {product}."})


class SqlTest(unittest.TestCase):
    def test_escapes_single_quotes(self) -> None:
        self.assertEqual(b.sql_literal("We're happy"), "'We''re happy'")

    def test_upserts_every_scenario_and_reactivates_it(self) -> None:
        sql = b.render_migration([b.scenario(ITEM)])
        self.assertIn("'objection-data-send-me-an-email'", sql)
        self.assertIn("on conflict (slug) do update", sql)
        self.assertIn("archived_at = null", sql)
        self.assertIn("buyer_persona = excluded.buyer_persona", sql)

    def test_archives_every_scenario_not_in_the_data_before_the_upsert(self) -> None:
        sql = b.render_migration([b.scenario(ITEM)])
        archive = sql.index("set archived_at = now()")
        self.assertLess(archive, sql.index("insert into public.scenarios"))
        self.assertIn("slug <> all (array['objection-data-send-me-an-email'])", sql)
        self.assertNotIn("delete from", sql)

    def test_completes_rounds_left_with_only_archived_moments_after_the_upsert(self) -> None:
        sql = b.render_migration([b.scenario(ITEM)])
        complete = sql.index("update public.practice_rounds r set completed_at = now()")
        self.assertGreater(complete, sql.index("insert into public.scenarios"))
        self.assertIn("s.archived_at is null", sql[complete:])


class SourceDataTest(unittest.TestCase):
    scenarios: list[b.Scenario]

    @classmethod
    def setUpClass(cls) -> None:
        cls.scenarios = b.load_scenarios()

    def test_library_size_and_coverage(self) -> None:
        self.assertGreaterEqual(len(self.scenarios), 72)
        pairs = {(s["call_stage"], s["product_area"]) for s in self.scenarios}
        for stage in b.CALL_STAGES:
            for area in b.PRODUCT_AREAS:
                self.assertIn((stage, area), pairs)

    def test_extra_depth_on_objection_discovery_and_pricing(self) -> None:
        stages = [s["call_stage"] for s in self.scenarios]
        for stage in ("objection", "discovery", "pricing"):
            self.assertGreaterEqual(stages.count(stage), 2 * len(b.PRODUCT_AREAS), stage)

    def test_difficulty_spread_is_roughly_30_45_25(self) -> None:
        total = len(self.scenarios)
        for level, share in ((1, 0.30), (2, 0.45), (3, 0.25)):
            actual = sum(s["difficulty"] == level for s in self.scenarios) / total
            self.assertAlmostEqual(actual, share, delta=0.07, msg=f"difficulty {level}")

    def test_every_scenario_is_adapted_to_the_learners_product(self) -> None:
        for s in self.scenarios:
            with self.subTest(s["slug"]):
                self.assertIn("{product} ({product_summary})", s["situation"])
                self.assertIn("{product}", s["reference_answer"])

    def test_every_scenario_is_written_for_a_spoken_answer(self) -> None:
        for s in self.scenarios:
            with self.subTest(slug=s["slug"]):
                self.assertRegex(s["slug"], r"^[a-z0-9]+(-[a-z0-9]+)*$")
                self.assertTrue(s["slug"].startswith(f"{s['call_stage']}-{s['product_area']}-"))
                self.assertGreaterEqual(len(s["rubric"]["criteria"]), 4)
                self.assertLessEqual(len(s["rubric"]["criteria"]), 6)
                self.assertGreaterEqual(len(s["rubric"]["red_flags"]), 2)
                self.assertLessEqual(len(s["rubric"]["red_flags"]), 4)
                words = len(s["reference_answer"].split())
                self.assertGreaterEqual(words, 60)
                self.assertLessEqual(words, 140)
                self.assertRegex(s["reference_answer"].rstrip(), r"[?.!]$")

    def test_committed_migration_is_current(self) -> None:
        self.assertEqual(
            b.latest_output().read_text(encoding="utf-8"), b.render_migration(self.scenarios)
        )

    def test_a_new_migration_sorts_after_every_existing_one(self) -> None:
        newest = max(p.name for p in b.MIGRATIONS.glob("*.sql"))
        self.assertGreater(b.next_output().name, newest)
        self.assertFalse(b.next_output().exists())


if __name__ == "__main__":
    unittest.main()
