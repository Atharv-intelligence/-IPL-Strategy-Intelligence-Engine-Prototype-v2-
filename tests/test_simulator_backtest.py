import shutil
from unittest import TestCase, skipUnless

import pandas as pd

from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data
from analytics.simulator_backtest import backtest, metrics, prepare, schedule


class TestSimulatorBacktest(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.matches = pd.read_csv(MATCH_PATH)
        cls.data = load_data(RECENT_PATH)
        cls.rows, cls.complete, cls.excluded = schedule(cls.data, cls.matches)
        cls.days, cls.observed = prepare(cls.rows, cls.complete)

    def test_first_innings_eligibility_is_independent_of_the_chase(self):
        self.assertEqual(self.excluded.balls.to_dict(), {1473471: 84, 1473495: 61})
        self.assertEqual(len(self.complete), 72)
        self.assertIn(1473492, self.observed.index)  # No second innings
        self.assertEqual(self.observed.loc[1473508, ["balls", "wickets"]].tolist(), [85, 10])
        with self.assertRaisesRegex(ValueError, "no recorded first innings"):
            schedule(self.data.loc[self.data.match_id.ne(1473511)], self.matches)

    def test_doubleheaders_share_only_earlier_history(self):
        self.assertEqual(len(self.observed), 61)
        self.assertEqual(self.observed.iloc[0].date, pd.Timestamp("2025-03-31"))
        self.assertEqual(self.observed.iloc[0].prior, 11)
        grouped = self.observed.groupby("date")
        self.assertLess(len(self.days), len(self.observed))
        self.assertEqual(len(self.days), len(grouped))
        for day, (date, games) in zip(self.days, grouped):
            previous = self.complete.loc[self.complete.date < date]
            self.assertTrue(set(previous.index).isdisjoint(games.index))
            self.assertEqual(set(games.prior), {len(previous)})
            self.assertEqual(set(games.baseline), {previous.total.median()})
            self.assertEqual(day["games"], games[["bat", "bowl"]].values.tolist())
            # Reconcile the actual simulator inputs, not just date labels.
            league = day["season"]["league"][0]
            for key, column in [("runs", "total"), ("balls", "balls"), ("wickets", "wickets")]:
                self.assertEqual(sum(p[key] for p in league), previous[column].sum())

    def test_reference_and_percentile_endpoints(self):
        row = self.observed.loc[1473511]
        self.assertEqual([row.prior, row.total, row.baseline, row.lo, row.hi], [71, 190, 196, 152, 231])
        error, covered, width = metrics(self.observed, "lo", "baseline", "hi")
        self.assertAlmostEqual(error, 1742 / 61)
        self.assertEqual(covered, 48)
        self.assertAlmostEqual(width, 4908 / 61)

    @skipUnless(shutil.which("node"), "Node.js is needed to replay the browser simulator")
    def test_browser_simulator_scores_the_published_benchmark(self):
        results = backtest(self.days, self.observed)
        self.assertEqual(results.loc[1473511, ["p10", "median", "p90"]].tolist(), [163, 192, 220])
        error, covered, width = metrics(results, "p10", "median", "p90")
        self.assertAlmostEqual(error, 1786 / 61)
        self.assertEqual(covered, 40)
        self.assertAlmostEqual(width, 3601 / 61)
