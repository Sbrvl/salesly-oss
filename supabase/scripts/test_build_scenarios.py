import unittest

import build_scenarios as b

SALES_ROW = {
    "title": "Budget is frozen",
    "topic": "Timing",
    "skill": "Objection Handling",
    "difficulty": "Medium",
    "situation": "The buyer says there is a budget freeze.",
    "prompt": "We cannot spend until the budget opens again.",
    "must_cover": "Acknowledge the budget constraint|Clarify timing of budget cycle",
    "good_to_cover": "Quantify ROI or savings",
    "red_flags": "Ignore the buyer’s context|Push for a close immediately",
    "reference_answer": "I hear you. When does the budget cycle reopen?",
}


class SlugifyTest(unittest.TestCase):
    def test_lowercases_and_hyphenates(self) -> None:
        self.assertEqual(b.slugify("Is your company reliable?"), "is-your-company-reliable")

    def test_drops_typographic_apostrophes(self) -> None:
        self.assertEqual(b.slugify("Ignore the buyer’s context"), "ignore-the-buyers-context")


class SalesScenarioTest(unittest.TestCase):
    def test_maps_rubric_columns_to_weighted_criteria(self) -> None:
        scenario = b.sales_scenario(SALES_ROW)
        self.assertEqual(
            [(c["id"], c["weight"]) for c in scenario["rubric"]["criteria"]],
            [
                ("acknowledge-the-budget-constraint", 2),
                ("clarify-timing-of-budget-cycle", 2),
                ("quantify-roi-or-savings", 1),
            ],
        )
        self.assertEqual(
            scenario["rubric"]["red_flags"][0],
            {"id": "ignore-the-buyers-context", "label": "Ignore the buyer’s context"},
        )
        self.assertEqual(scenario["slug"], "sales-budget-is-frozen")
        self.assertEqual(scenario["difficulty"], 2)

    def test_rejects_unknown_difficulty(self) -> None:
        with self.assertRaises(ValueError):
            b.sales_scenario({**SALES_ROW, "difficulty": "Extreme"})

    def test_rejects_duplicate_criteria(self) -> None:
        with self.assertRaises(ValueError):
            b.sales_scenario({**SALES_ROW, "good_to_cover": "Acknowledge the budget constraint"})


class SqlTest(unittest.TestCase):
    def test_escapes_single_quotes(self) -> None:
        self.assertEqual(b.sql_literal("We're happy"), "'We''re happy'")

    def test_renders_one_row_per_scenario(self) -> None:
        sql = b.render_migration([b.sales_scenario(SALES_ROW)])
        self.assertIn("'sales-budget-is-frozen'", sql)
        self.assertIn("on conflict (slug) do update", sql)


class SourceDataTest(unittest.TestCase):
    def test_source_data_is_valid(self) -> None:
        scenarios = b.load_scenarios()
        kinds = [s["kind"] for s in scenarios]
        self.assertEqual(kinds.count("sales"), 59)
        self.assertEqual(kinds.count("interview"), 24)
        for s in scenarios:
            with self.subTest(slug=s["slug"]):
                self.assertRegex(s["slug"], r"^[a-z0-9]+(-[a-z0-9]+)*$")
                self.assertGreaterEqual(len(s["rubric"]["criteria"]), 3)
                self.assertLessEqual(len(s["rubric"]["criteria"]), 5)
                self.assertGreaterEqual(len(s["rubric"]["red_flags"]), 2)


if __name__ == "__main__":
    unittest.main()
