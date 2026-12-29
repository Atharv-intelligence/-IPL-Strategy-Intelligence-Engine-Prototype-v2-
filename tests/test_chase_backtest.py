import shutil
from unittest import TestCase, skipUnless

import pandas as pd

from analytics.chase_backtest import EXPORT, TARGETS, backtest, losses, prepare, standard_games
from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data


class TestChaseBacktest(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.matches = pd.read_csv(MATCH_PATH)
        cls.targets = pd.read_csv(TARGETS)
        cls.data = load_data(RECENT_PATH)
        rows, cls.games = standard_games(cls.data, cls.matches, cls.targets)
        cls.days, cls.observed = prepare(rows, cls.games)
        cls.replay = pd.read_csv(EXPORT, index_col="match_id")

    def test_standard_games_and_early_finishes(self):
        self.assertEqual(set(self.targets.match_id) - set(self.games.index),
                         {1473471, 1473481, 1473492, 1473493, 1473495})
        finished = self.games.loc[~self.games.active]
        self.assertEqual(set(finished.index), {1473449, 1473462, 1473508})
        self.assertTrue(set(finished.index).isdisjoint(self.observed.index))
        self.assertEqual(self.observed.iloc[0].date, pd.Timestamp("2025-04-01"))
        final = self.observed.loc[1473511]
        self.assertEqual([final.runs, final.wickets, final.target, final.prior, final.prior_wins],
                         [119, 4, 191, 68, 35])

    def test_metadata_must_agree_with_the_deliveries(self):
        for bad in [self.targets.iloc[1:], pd.concat([self.targets, self.targets.iloc[:1]])]:
            with self.assertRaisesRegex(ValueError, "one chase metadata"):
                standard_games(self.data, self.matches, bad)
        for column, value in [("target_runs", 192), ("result", "second")]:
            bad = self.targets.copy()
            bad.loc[bad.match_id.eq(1473511), column] = value
            with self.assertRaisesRegex(ValueError, "disagrees"):
                standard_games(self.data, self.matches, bad)

    def test_inputs_use_only_previous_dates_and_the_real_checkpoint(self):
        self.assertEqual((len(self.days), len(self.observed)), (45, 55))
        for day, (date, today) in zip(self.days, self.observed.groupby("date")):
            prior = self.games.loc[self.games.date.lt(date)]
            self.assertGreaterEqual(len(prior), 10)
            self.assertEqual(set(today.prior), {len(prior)})
            self.assertEqual(set(today.prior_wins), {prior.result.eq("second").sum()})
            for key in ["runs", "balls", "wickets"]:
                total = sum(p[key] for p in day["season"]["league"][1])
                self.assertEqual(total, prior["end_" + key].sum())
            self.assertEqual(day["games"], [
                dict(id=i, first=r["first"], second=r["second"], runs=r.runs,
                     wickets=r.wickets, target=r.target, trials=5000)
                for i, r in today.iterrows()
            ])

    def test_scores_and_single_match_sensitivity(self):
        scores = losses(self.replay)
        self.assertEqual(self.replay.result.eq("second").sum(), 26)
        self.assertEqual(self.replay.loc[1473469, "result"], "tie")
        self.assertAlmostEqual(scores.loc[1473469, "team"], (1766 / 5000) ** 2)
        self.assertAlmostEqual(scores.team.mean(), 0.0833443215)
        self.assertAlmostEqual(scores.league.mean(), 0.0789447738)
        self.assertAlmostEqual(scores.earlier.mean(), 0.2599878825)
        gap = scores.team - scores.league
        self.assertEqual(gap.abs().idxmax(), 1473510)
        self.assertAlmostEqual(gap.drop(1473510).mean(), 0.0006180785)

    @skipUnless(shutil.which("node"), "Node.js is needed to replay the browser simulator")
    def test_browser_engine_reproduces_every_published_count(self):
        results = backtest(self.days, self.observed)
        self.assertEqual(results.to_csv(date_format="%Y-%m-%d", lineterminator="\n"),
                         EXPORT.read_text(encoding="utf-8"))
