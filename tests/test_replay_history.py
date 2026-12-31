"""Reconcile replay scorecards and earlier-date event counts to raw deliveries."""

from collections import Counter
from itertools import groupby
from unittest import TestCase

import pandas as pd

from analytics.build_demo import chase_checkpoints, replay_records
from analytics.chase_backtest import EXPORT, TARGETS, prepare, standard_games
from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data


def event(ball):
    legal = ball.wide_runs == ball.noball_runs == 0
    wicket = pd.notna(ball.player_dismissed) and ball.dismissal_kind not in ("retired hurt", "retired not out")
    return ball.total_runs, int(legal), int(wicket)


def histogram(balls):
    counts = Counter(event(ball) for ball in balls)
    return [[*outcome, n] for outcome, n in sorted(counts.items())]


class TestReplayHistory(TestCase):
    @classmethod
    def setUpClass(cls):
        deliveries = load_data(RECENT_PATH)
        matches = pd.read_csv(MATCH_PATH)
        targets = pd.read_csv(TARGETS)
        cls.rows, games = standard_games(deliveries, matches, targets)
        cls.days, cls.observed = prepare(cls.rows, games)
        cls.results = pd.read_csv(EXPORT, index_col="match_id")
        cls.records = replay_records(cls.rows, cls.days, cls.observed, cls.results)

        standard = targets.loc[
            targets.result.ne("no result") & targets.target_overs.eq(20) & targets.method.isna(), "match_id"
        ]
        chases = deliveries.loc[
            deliveries.match_id.isin(standard) & deliveries.inning.eq(2) & deliveries.is_super_over.eq(0)
        ]
        cls.raw = {i: list(group.itertuples(index=False)) for i, group in chases.groupby("match_id")}
        cls.dates = dict(zip(matches.match_id, matches.date))

    def test_all_over_ends_and_bowlers_in_delivery_order(self):
        self.assertEqual(len(self.records), 55)
        self.assertEqual(sum(len(r["overs"]) for r in self.records), 278)
        for record in self.records:
            with self.subTest(match=record["match_id"]):
                runs = wickets = balls = 0
                expected = []
                for over, deliveries in groupby(self.raw[record["match_id"]], key=lambda ball: ball.over):
                    bowlers = []
                    for ball in deliveries:
                        scored, legal, wicket = event(ball)
                        runs += scored
                        wickets += wicket
                        balls += legal
                        if ball.bowler not in bowlers:
                            bowlers.append(ball.bowler)
                    if over >= 15:
                        expected.append(dict(runs=runs, wickets=wickets, balls=balls, bowlers=bowlers))
                self.assertEqual(record["overs"], expected)

    def test_only_earlier_standard_chases_contribute_to_each_history(self):
        for record in self.records:
            with self.subTest(match=record["match_id"]):
                prior = [i for i in self.raw if self.dates[i] < record["date"]]
                self.assertEqual(len(prior), record["prior"])
                death = [ball for i in prior for ball in self.raw[i] if ball.over >= 16]
                self.assertEqual(record["history"], {
                    "bat": histogram(b for b in death if b.batting_team == record["second"]),
                    "bowl": histogram(b for b in death if b.bowling_team == record["first"]),
                    "league": histogram(death),
                })

    def test_stale_results_cannot_be_combined_with_new_deliveries(self):
        for column in self.observed.columns:
            with self.subTest(column=column):
                stale = self.results.copy()
                old = stale.loc[1473511, column]
                stale.loc[1473511, column] = old + "?" if isinstance(old, str) else old + 1
                with self.assertRaisesRegex(ValueError, "Stale chase-replay"):
                    replay_records(self.rows, self.days, self.observed, stale)

    def test_winning_wide_preserves_the_finish_at_the_same_ball_count(self):
        # The 15th over changes bowlers. The first delivery of the next is a wide.
        chase = pd.DataFrame({
            "match_id": [1] * 91, "over": [i // 6 + 1 for i in range(91)],
            "total_runs": [1] * 91, "team_wicket": [False] * 91, "legal": [True] * 90 + [False],
            "bowler": ["Z"] * 87 + ["A"] * 3 + ["B"],
        })
        self.assertEqual(chase_checkpoints(chase)[1], [
            dict(runs=90, wickets=0, balls=90, bowlers=["Z", "A"]),
            dict(runs=91, wickets=0, balls=90, bowlers=["B"]),
        ])
