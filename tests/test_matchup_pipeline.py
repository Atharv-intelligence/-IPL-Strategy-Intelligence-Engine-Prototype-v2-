from io import StringIO
from unittest import TestCase

import pandas as pd

from analytics.advanced_analytics import (
    get_best_economy, get_best_strike_rates, get_top_run_scorers, get_top_wicket_takers,
)
from analytics.matchup_analysis import create_matchup_stats
from analytics.matchup_scoring import create_matchup_score
from analytics.preprocessing import load_data


def delivery(**changes):
    return {
        "match_id": 1, "over": 1, "batsman": "A", "bowler": "B",
        "batsman_runs": 0, "wide_runs": 0, "noball_runs": 0, "is_super_over": 0,
        "player_dismissed": None, "dismissal_kind": None, **changes,
    }


class TestDeliveryAccounting(TestCase):
    def test_load_raw_data_without_derived_columns(self):
        data = load_data()
        self.assertFalse(data.empty)
        self.assertTrue(create_matchup_stats(data.head(20))["balls_faced"].sum() > 0)

    def test_missing_column_error_names_fields(self):
        with self.assertRaisesRegex(ValueError, "missing columns: .*wide_runs"):
            load_data(StringIO("batsman,bowler\nA,B\n"))

    def test_wides_no_balls_byes_and_super_overs(self):
        data = pd.DataFrame([
            delivery(wide_runs=2),
            delivery(noball_runs=1, batsman_runs=4),
            delivery(bye_runs=2, total_runs=2),
            delivery(match_id=2, player_dismissed="A", dismissal_kind="caught"),
            delivery(match_id=2, is_super_over=1, batsman_runs=6),
        ])
        before = data.copy()
        pair = create_matchup_stats(data).iloc[0]
        self.assertEqual((pair.matches, pair.runs_scored, pair.balls_faced), (2, 4, 3))
        self.assertEqual(pair.dismissals, 1)
        self.assertAlmostEqual(pair.strike_rate, 400 / 3)
        self.assertEqual(get_top_run_scorers(data).iloc[0].total_runs, 4)
        self.assertAlmostEqual(get_best_strike_rates(data).iloc[0].strike_rate, 400 / 3)
        bowling = get_best_economy(data).iloc[0]
        self.assertEqual((bowling.runs_conceded, bowling.balls_bowled), (7, 2))
        self.assertEqual(bowling.economy, 21)
        pd.testing.assert_frame_equal(data, before)

    def test_only_bowler_dismissals_of_the_striker_count(self):
        data = pd.DataFrame([
            delivery(player_dismissed="C", dismissal_kind="run out"),
            delivery(player_dismissed="A", dismissal_kind="run out"),
            delivery(player_dismissed="A", dismissal_kind="retired hurt"),
            delivery(player_dismissed="A", dismissal_kind="bowled"),
            delivery(player_dismissed="A", dismissal_kind="caught", is_super_over=1),
        ])
        self.assertEqual(create_matchup_stats(data).iloc[0].dismissals, 1)
        self.assertEqual(get_top_wicket_takers(data).iloc[0].total_wickets, 1)

    def test_wide_only_stumping_has_a_wicket_but_no_rate(self):
        data = pd.DataFrame([
            delivery(wide_runs=1, player_dismissed="A", dismissal_kind="stumped")
        ])
        pair = create_matchup_score(create_matchup_stats(data)).iloc[0]
        self.assertEqual((pair.balls_faced, pair.dismissals), (0, 1))
        self.assertTrue(pd.isna(pair.strike_rate))
        self.assertEqual(pair.matchup_type, "Insufficient data")
        self.assertTrue(get_best_strike_rates(data).empty)
        self.assertTrue(get_best_economy(data).empty)

    def test_thresholds_and_non_mutating_scoring(self):
        stats = pd.DataFrame({
            "strike_rate": [99, 100, 140, 141, 151],
            "dismissals": [1, 1, 0, 0, 1],
        })
        scored = create_matchup_score(stats)
        self.assertNotIn("matchup_type", stats)
        self.assertEqual(scored["matchup_type"].tolist(), [
            "Dangerous", "Balanced", "Balanced", "Favorable", "Balanced",
        ])
        self.assertTrue(create_matchup_score(stats.iloc[:0]).empty)
