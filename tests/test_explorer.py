from pathlib import Path
from unittest import TestCase

import pandas as pd
from streamlit.testing.v1 import AppTest

from analytics.feature_engineering import regulation_balls
from analytics.import_cricsheet import EXPECTED
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context
from recommendation_engine.recommendations import (
    bowling_options, compare_bowlers, comparison_cutoff, scoring_sensitivity,
)


class TestComparisons(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_data()

    def test_match_index_covers_every_delivery_once(self):
        matches = pd.read_csv(MATCH_PATH)
        data = with_match_context(self.data, matches)
        self.assertEqual(set(matches.match_id), set(self.data.match_id))
        self.assertEqual(data.match_id.nunique(), 1169)
        self.assertEqual(len(data), 278205)
        self.assertEqual(set(data.season), set(range(2008, 2026)))
        self.assertEqual(matches.loc[matches.season.ge(2018)].season.value_counts().to_dict(), EXPECTED)
        self.assertTrue(pd.to_datetime(data.date).dt.year.eq(data.season).all())
        pd.testing.assert_frame_equal(data[self.data.columns], self.data)

    def test_new_seasons_include_the_2025_final_and_exclude_super_overs_from_totals(self):
        matches = pd.read_csv(MATCH_PATH)
        latest = matches.sort_values("date").iloc[-1]
        self.assertEqual((latest.date, latest.match_id), ("2025-06-03", 1473511))
        final = self.data.loc[self.data.match_id.eq(latest.match_id)]
        self.assertEqual(final.groupby("inning").total_runs.sum().to_dict(), {1: 190, 2: 184})
        self.assertEqual(final.loc[final.batsman.eq("V Kohli"), "batsman_runs"].sum(), 43)
        new = self.data.loc[self.data.match_id.isin(matches.loc[matches.season.ge(2018), "match_id"])]
        self.assertEqual(len(new), 127745)
        self.assertTrue(new.is_super_over.eq(new.inning.gt(2)).all())
        self.assertEqual(len(regulation_balls(new)), 127655)
        self.assertTrue(new.total_runs.eq(new.batsman_runs + new.extra_runs).all())
        self.assertTrue(new.over.between(1, 20).all())
        self.assertTrue({"Navdeep Saini", "Arshad Khan"}.issubset(set(new.bowler)))
        self.assertFalse(new.bowler.isin(["NA Saini", "Arshad Khan (2)"]).any())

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
        self.assertEqual(pairs.bowler.head(2).tolist(), ["RA Jadeja", "A Mishra"])
        self.assertEqual(pairs.balls_faced.head(2).tolist(), [134, 93])
        self.assertEqual(pairs.runs_scored.head(2).tolist(), [140, 127])
        self.assertEqual(pairs.dismissals.head(2).tolist(), [3, 3])
        self.assertEqual(pairs.matches.head(2).tolist(), [19, 15])
        self.assertAlmostEqual(reference, 100 * 4037 / 3233)
        self.assertAlmostEqual(pairs.strike_rate.iloc[1] - pairs.strike_rate.iloc[0], 32.08, places=2)

    def test_cutoff_is_inclusive_and_does_not_change_the_reference(self):
        pairs, reference = compare_bowlers(self.data, "V Kohli", "Middle", 134)
        self.assertEqual(pairs.bowler.tolist(), ["RA Jadeja"])
        empty, same = compare_bowlers(self.data, "V Kohli", "Middle", 135)
        self.assertTrue(empty.empty)
        self.assertEqual(reference, same)
        missing, rate = compare_bowlers(self.data, "Unknown player")
        self.assertTrue(missing.empty)
        self.assertIsNone(rate)

    def test_comparison_cutoff_requires_two_positive_records_and_respects_ties(self):
        records = pd.DataFrame({
            "bowler": ["A", "B", "C", "D", "E"], "balls_faced": [2, 0, 30, 10, 10],
        })
        self.assertEqual(comparison_cutoff(records, [], 24), 10)
        self.assertEqual(comparison_cutoff(records, ["D", "E"], 24), 10)
        self.assertEqual(comparison_cutoff(records, ["A", "D", "Missing"], 24), 2)
        self.assertIsNone(comparison_cutoff(records, ["A", "B", "Missing"], 24))
        self.assertIsNone(comparison_cutoff(records, ["Missing"], 24))
        self.assertIsNone(comparison_cutoff(pd.DataFrame(columns=records.columns), [], 24))
        self.assertIsNone(comparison_cutoff(records, [], 10))

    def test_shortlist_separates_runs_from_dismissals_and_reports_exclusions(self):
        pairs, reference = compare_bowlers(self.data, "SR Watson", "Middle", 1)
        names = ["RA Jadeja", "PP Chawla", "No record", "A Mishra"]
        options, excluded = bowling_options(pairs, names, 36)
        self.assertEqual(options.bowler.tolist(), ["A Mishra", "RA Jadeja", "PP Chawla"])
        self.assertEqual(options.runs_scored.tolist(), [79, 57, 61])
        self.assertEqual(options.balls_faced.tolist(), [67, 44, 36])
        self.assertEqual(options.matches.tolist(), [12, 6, 7])
        self.assertEqual(options.dismissals.tolist(), [5, 3, 3])
        self.assertEqual(options.dismissals_per_100.round(2).tolist(), [7.46, 6.82, 8.33])
        self.assertEqual(excluded, {"No record": 0})
        self.assertAlmostEqual(reference, 100 * 2006 / 1307)
        empty, excluded = bowling_options(pairs, names, 68)
        self.assertTrue(empty.empty)
        self.assertEqual(excluded["RA Jadeja"], 44)
        self.assertNotIn("dismissals_per_100", pairs)
        kohli, _ = compare_bowlers(self.data, "V Kohli", "Middle", 24)
        tied, _ = bowling_options(kohli, ["RD Chahar", "AR Patel"], 24)
        self.assertEqual(tied.strike_rate.tolist(), [100, 100])
        self.assertEqual(tied.bowler.tolist(), ["AR Patel", "RD Chahar"])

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
    def test_latest_season_matches_the_browser_and_includes_the_final(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.multiselect[0].select(2025).run()
        self.assertEqual(app.slider[0].value, 24)
        self.assertFalse(app.metric)
        self.assertIn("Small sample", app.caption[-1].value)
        self.assertEqual(app.button[0].label, "Compare at 20 balls")
        app.button[0].click().run()
        self.assertFalse(app.exception)
        self.assertEqual(app.slider[0].value, 20)
        self.assertEqual(app.multiselect[0].value, [2025])
        self.assertFalse(app.button)
        self.assertEqual([m.value for m in app.metric], ["135.00", "120.00"])
        self.assertIn("132.02", app.caption[1].value)
        self.assertIn(1473511, app.dataframe[0].value["Match ID"].values)

    def test_one_bowler_recovery_keeps_the_shortlist_and_never_offers_zero_balls(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.multiselect[0].select(2025).run()
        app.slider[0].set_value(20).run()
        app.multiselect[2].set_value(["YS Chahal", "A Mishra"]).run()
        self.assertEqual(len(app.metric), 1)
        self.assertFalse(app.button)
        app.multiselect[2].select("KA Jamieson").run()
        self.assertEqual(app.slider[0].value, 20)
        self.assertEqual(app.button[0].label, "Compare at 1 ball")
        app.button[0].click().run()
        self.assertFalse(app.exception)
        self.assertEqual(app.slider[0].value, 1)
        self.assertEqual(app.multiselect[2].value, ["YS Chahal", "A Mishra", "KA Jamieson"])
        self.assertEqual({box.value for box in app.selectbox[2:]}, {"YS Chahal", "KA Jamieson"})
        self.assertIn("Small sample", app.warning[0].value)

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
        app.multiselect[2].set_value(["Kuldeep Yadav", "Rashid Khan"]).run()
        self.assertTrue(any("None of these bowlers" in m.value for m in app.markdown))

    def test_available_bowlers_and_single_match_reversal(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        app = AppTest.from_file(str(home), default_timeout=30).run()
        app.selectbox[0].select("SR Watson").run()
        app.multiselect[2].set_value(["RA Jadeja", "A Mishra"]).run()
        self.assertFalse(app.exception)
        self.assertEqual([m.value for m in app.metric], ["117.91", "129.55"])
        self.assertIn("153.48", app.caption[1].value)
        self.assertTrue(any("A Mishra (7.46)" in m.value for m in app.markdown))
        self.assertTrue(any("match 410 reverses" in c.value for c in app.caption))
        log = app.dataframe[0].value
        jadeja = log.loc[(log.Bowler == "RA Jadeja") & (log["Match ID"] != 410)]
        self.assertEqual(jadeja[["Runs", "Balls"]].sum().tolist(), [40, 37])
        app.slider[0].set_value(45).run()
        self.assertEqual(len(app.metric), 1)
        self.assertTrue(any("RA Jadeja (44)" in c.value for c in app.caption))
        app.slider[0].set_value(68).run()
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
        self.assertEqual([m.value for m in app.metric], ["134.48", "97.37"])
        self.assertIn(f"{100 * 1871 / 1475:.2f}", app.caption[1].value)
        log = app.dataframe[0].value
        self.assertEqual(set(log.Situation), {"Chasing"})
        totals = log.groupby("Bowler")[["Runs", "Balls", "Dismissals"]].sum()
        self.assertEqual(totals.loc["A Mishra"].tolist(), [78, 58, 2])
        self.assertEqual(totals.loc["RA Jadeja"].tolist(), [37, 38, 1])

        app.multiselect[0].select(2016).run()
        app.multiselect[1].select("M Chinnaswamy Stadium").run()
        self.assertEqual(app.button[0].label, "Compare at 8 balls")
        app.button[0].click().run()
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
        self.assertEqual([m.value for m in app.metric], ["104.48", "136.56"])
        self.assertIn("32.08", app.info[0].value)
        app.selectbox[2].select("A Mishra").run()
        self.assertFalse(app.exception)
        self.assertNotEqual(app.selectbox[2].value, app.selectbox[3].value)
        app.slider[0].set_value(134).run()
        self.assertFalse(app.exception)
        self.assertEqual(len(app.metric), 1)
        app.slider[0].set_value(135).run()
        self.assertFalse(app.exception)
        self.assertIn("No bowler", app.info[0].value)
        app.selectbox[1].select("Powerplay").run()
        app.slider[0].set_value(24).run()
        self.assertFalse(app.exception)
        self.assertEqual(len(app.metric), 2)
