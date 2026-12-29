"""Check regulation targets and batting order independently of the source ZIP."""

from unittest import TestCase

from analytics.import_cricsheet import chase_target


class TestChaseImport(TestCase):
    def setUp(self):
        self.match = {
            "info": {"teams": ["A", "B"], "outcome": {"winner": "A"}},
            "innings": [{"team": "B"}, {"team": "A", "target": {"runs": 191, "overs": 20}}],
        }

    def test_winner_follows_batting_order_and_tie_ignores_eliminator(self):
        self.assertEqual(chase_target(1, self.match), (1, 191, 20, "", "second"))
        self.match["info"]["outcome"] = {"winner": "B", "method": "D/L"}
        self.match["innings"][1]["target"] = {"runs": 147, "overs": 19}
        self.assertEqual(chase_target(1, self.match), (1, 147, 19, "D/L", "first"))
        self.match["info"]["outcome"] = {"result": "tie", "eliminator": "B"}
        self.match["innings"].append({"team": "A", "super_over": True})
        self.assertEqual(chase_target(1, self.match), (1, 147, 19, "", "tie"))

    def test_no_result_keeps_a_target_only_when_a_chase_started(self):
        self.match["info"]["outcome"] = {"result": "no result"}
        self.assertEqual(chase_target(1, self.match), (1, 191, 20, "", "no result"))
        self.match["innings"].pop()
        self.assertEqual(chase_target(1, self.match), (1, None, None, "", "no result"))

    def test_unknown_winner_and_missing_target_fail(self):
        self.match["info"]["outcome"] = {"winner": "C"}
        with self.assertRaisesRegex(ValueError, "Unexpected outcome"):
            chase_target(1, self.match)
        self.match["info"]["outcome"] = {"winner": "A"}
        del self.match["innings"][1]["target"]
        with self.assertRaisesRegex(ValueError, "Unexpected 2025 chase target"):
            chase_target(1, self.match)
