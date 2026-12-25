from pathlib import Path
from unittest import TestCase

import pandas as pd
from streamlit.testing.v1 import AppTest

from analytics.preprocessing import load_data
from recommendation_engine.recommendations import compare_bowlers


class TestComparisons(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_data()

    def test_readme_example_reproduces_from_bundled_data(self):
        pairs, reference = compare_bowlers(self.data, "V Kohli", "Middle", 24)
        self.assertEqual(pairs.bowler.head(2).tolist(), ["A Mishra", "RA Jadeja"])
        self.assertEqual(pairs.balls_faced.head(2).tolist(), [81, 73])
        self.assertEqual(pairs.runs_scored.head(2).tolist(), [114, 74])
        self.assertEqual(pairs.dismissals.head(2).tolist(), [1, 2])
        self.assertEqual(pairs.matches.head(2).tolist(), [11, 10])
        self.assertAlmostEqual(reference, 100 * 2268 / 1801)
        self.assertAlmostEqual(pairs.strike_rate.iloc[0] - pairs.strike_rate.iloc[1], 39.37, places=2)

    def test_cutoff_is_inclusive_and_does_not_change_the_reference(self):
        pairs, reference = compare_bowlers(self.data, "V Kohli", "Middle", 81)
        self.assertEqual(pairs.bowler.tolist(), ["A Mishra"])
        empty, same = compare_bowlers(self.data, "V Kohli", "Middle", 82)
        self.assertTrue(empty.empty)
        self.assertEqual(reference, same)
        missing, rate = compare_bowlers(self.data, "Unknown player")
        self.assertTrue(missing.empty)
        self.assertIsNone(rate)

    def test_phase_boundaries_and_player_isolation(self):
        data = pd.DataFrame({
            "batsman": ["A"] * 4 + ["Other"], "bowler": ["B"] * 5,
            "over": [6, 7, 15, 16, 10], "batsman_runs": [1, 2, 3, 4, 6],
            "match_id": 1, "is_super_over": 0, "wide_runs": 0, "noball_runs": 0,
            "dismissal_kind": None, "player_dismissed": None,
        })
        for phase, runs in [("Powerplay", 1), ("Middle", 5), ("Death", 4), ("All", 10)]:
            with self.subTest(phase=phase):
                pairs, _ = compare_bowlers(data, "A", phase, 1)
                self.assertEqual(pairs.runs_scored.tolist(), [runs])
        with self.assertRaises(ValueError):
            compare_bowlers(data, "A", "Unknown")
        with self.assertRaises(ValueError):
            compare_bowlers(data, "A", min_balls=0)


class TestExplorerApp(TestCase):
    def test_open_compare_and_filter_to_one_then_no_bowlers(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        self.assertFalse(app.exception)
        self.assertEqual([m.value for m in app.metric], ["140.74", "101.37"])
        self.assertIn("39.37", app.info[0].value)
        app.selectbox[2].select("RA Jadeja").run()
        self.assertFalse(app.exception)
        self.assertNotEqual(app.selectbox[2].value, app.selectbox[3].value)
        app.slider[0].set_value(81).run()
        self.assertFalse(app.exception)
        self.assertEqual(len(app.metric), 1)
        app.slider[0].set_value(82).run()
        self.assertFalse(app.exception)
        self.assertIn("No bowler", app.info[0].value)
        app.selectbox[1].select("Powerplay").run()
        app.slider[0].set_value(24).run()
        self.assertFalse(app.exception)
        self.assertEqual(len(app.metric), 2)
