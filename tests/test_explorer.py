from pathlib import Path
from unittest import TestCase

import pandas as pd
from streamlit.testing.v1 import AppTest

from analytics.preprocessing import MATCH_PATH, load_data, with_match_context
from recommendation_engine.recommendations import bowling_options, compare_bowlers, scoring_sensitivity


class TestComparisons(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_data()

    def test_match_index_covers_every_delivery_once(self):
        matches = pd.read_csv(MATCH_PATH)
        data = with_match_context(self.data, matches)
        self.assertEqual(set(matches.match_id), set(self.data.match_id))
        self.assertEqual(data.match_id.nunique(), 636)
        self.assertEqual(set(data.season), set(range(2008, 2018)))
        self.assertTrue(pd.to_datetime(data.date).dt.year.eq(data.season).all())
        pd.testing.assert_frame_equal(data[self.data.columns], self.data)

    def test_rejects_ambiguous_missing_and_mismatched_fixtures(self):
        deliveries = self.data.head(1)
        matches = pd.read_csv(MATCH_PATH)
        fixture = matches.loc[matches.match_id.eq(deliveries.match_id.iloc[0])]
        with self.assertRaisesRegex(ValueError, "Duplicate match ID"):
            with_match_context(deliveries, pd.concat([fixture, fixture]))
        with self.assertRaisesRegex(ValueError, "missing from"):
            with_match_context(deliveries, fixture.iloc[:0])
        with self.assertRaisesRegex(ValueError, "Teams"):
            with_match_context(deliveries, fixture.assign(team1="Unrelated team"))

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

    def test_shortlist_separates_runs_from_dismissals_and_reports_exclusions(self):
        pairs, reference = compare_bowlers(self.data, "SR Watson", "Middle", 1)
        names = ["RA Jadeja", "PP Chawla", "No record", "A Mishra"]
        options, excluded = bowling_options(pairs, names, 36)
        self.assertEqual(options.bowler.tolist(), ["A Mishra", "RA Jadeja", "PP Chawla"])
        self.assertEqual(options.runs_scored.tolist(), [51, 57, 61])
        self.assertEqual(options.balls_faced.tolist(), [46, 44, 36])
        self.assertEqual(options.matches.tolist(), [8, 6, 7])
        self.assertEqual(options.dismissals.tolist(), [1, 3, 3])
        self.assertEqual(options.dismissals_per_100.round(2).tolist(), [2.17, 6.82, 8.33])
        self.assertEqual(excluded, {"No record": 0})
        self.assertAlmostEqual(reference, 146.9)
        empty, excluded = bowling_options(pairs, names, 47)
        self.assertTrue(empty.empty)
        self.assertEqual(excluded["RA Jadeja"], 44)
        self.assertNotIn("dismissals_per_100", pairs)
        tied, _ = bowling_options(pairs, ["AR Patel", "Harbhajan Singh"], 24)
        self.assertEqual(tied.strike_rate.tolist(), [100, 100])
        self.assertEqual(tied.bowler.tolist(), ["Harbhajan Singh", "AR Patel"])

    def test_omission_removes_shared_match_from_both_records(self):
        log = pd.DataFrame({
            "match_id": [1, 1, 2, 3], "bowler": ["A", "B", "A", "B"],
            "runs_scored": [5, 1, 2, 2], "balls_faced": [3, 3, 3, 3],
        })
        self.assertIn("match 1 leaves the scoring rates level", scoring_sensitivity(log, "A", "B"))
        self.assertIn("depends on it", scoring_sensitivity(log.iloc[:3], "A", "B"))
        log.loc[0, "runs_scored"] = 1
        self.assertIsNone(scoring_sensitivity(log, "A", "B"))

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
    def test_shortlist_flags_a_sparse_leader_outside_the_displayed_pair(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.multiselect[2].set_value(["A Mishra", "RA Jadeja", "PV Tambe"]).run()
        self.assertFalse(app.exception)
        self.assertEqual([box.value for box in app.selectbox[2:]], ["RA Jadeja", "A Mishra"])
        leader = next(m.value for m in app.markdown if "PV Tambe (3.70)" in m.value)
        self.assertIn("Balls 27 · Matches 4 · Dismissals 1", leader)
        self.assertIn("Small sample", leader)
        app.slider[0].set_value(28).run()
        self.assertFalse(any("PV Tambe (3.70)" in m.value for m in app.markdown))
        app.multiselect[2].set_value(["DJ Bravo", "R Ashwin"]).run()
        self.assertTrue(any("None of these bowlers" in m.value for m in app.markdown))

    def test_available_bowlers_and_single_match_reversal(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.selectbox[0].select("SR Watson").run()
        app.multiselect[2].set_value(["RA Jadeja", "A Mishra"]).run()
        self.assertFalse(app.exception)
        self.assertEqual([m.value for m in app.metric], ["110.87", "129.55"])
        self.assertIn("146.90", app.caption[1].value)
        self.assertTrue(any("RA Jadeja (6.82)" in m.value for m in app.markdown))
        self.assertTrue(any("match 410 reverses" in c.value for c in app.caption))
        log = app.dataframe[0].value
        jadeja = log.loc[(log.Bowler == "RA Jadeja") & (log["Match ID"] != 410)]
        self.assertEqual(jadeja[["Runs", "Balls"]].sum().tolist(), [40, 37])
        app.slider[0].set_value(45).run()
        self.assertEqual(len(app.metric), 1)
        self.assertTrue(any("RA Jadeja (44)" in c.value for c in app.caption))
        app.slider[0].set_value(47).run()
        self.assertFalse(app.exception)
        self.assertFalse(app.metric)
        self.assertIn("No selected bowler", app.info[0].value)
        app.multiselect[2].set_value([]).run()
        app.slider[0].set_value(24).run()
        self.assertEqual(len(app.metric), 2)

    def test_chase_log_matches_totals_and_filters_work_together(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.radio[0].set_value("Chasing").run()
        self.assertFalse(app.exception)
        self.assertEqual([m.value for m in app.metric], ["135.29", "97.37"])
        self.assertIn(f"{100 * 1063 / 842:.2f}", app.caption[1].value)
        log = app.dataframe[0].value
        self.assertEqual(set(log.Situation), {"Chasing"})
        totals = log.groupby("Bowler")[["Runs", "Balls", "Dismissals"]].sum()
        self.assertEqual(totals.loc["A Mishra"].tolist(), [69, 51, 1])
        self.assertEqual(totals.loc["RA Jadeja"].tolist(), [37, 38, 1])

        app.multiselect[0].select(2016).run()
        app.multiselect[1].select("M Chinnaswamy Stadium").run()
        self.assertIn("14 or lower", app.info[0].value)
        app.slider[0].set_value(8).run()
        self.assertFalse(app.exception)
        self.assertIn(f"{100 * 85 / 47:.2f}", app.caption[1].value)
        self.assertEqual(set(app.dataframe[0].value["Match ID"]), {611})
        self.assertEqual(set(app.dataframe[0].value["Bowler"]), {"R Bhatia", "A Zampa"})
        app.multiselect[1].set_value(["Buffalo Park"]).run()
        self.assertIn("No deliveries", app.info[0].value)
        self.assertFalse(app.metric)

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
