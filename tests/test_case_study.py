"""Independently reproduce the case study from raw CSV without the app or pandas."""

import csv
from fractions import Fraction
from pathlib import Path
from unittest import TestCase


ROOT = Path(__file__).resolve().parents[1]
BOWLERS = ("A Mishra", "RA Jadeja")


def rate(rows, bowler, omit=None):
    deliveries = [r for r in rows if r["bowler"] == bowler and r["match_id"] != omit]
    runs = sum(int(r["batsman_runs"]) for r in deliveries)
    balls = sum(int(r["wide_runs"]) == 0 for r in deliveries)
    return Fraction(100 * runs, balls)


def gap(rows, omit=None):
    return rate(rows, BOWLERS[0], omit) - rate(rows, BOWLERS[1], omit)


def omissions(rows):
    return {match: gap(rows, match) for match in {row["match_id"] for row in rows}}


class TestCaseStudy(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = {"V Kohli": [], "SR Watson": []}
        with (ROOT / "data/raw/deliveries (2).csv").open(encoding="utf-8", newline="") as raw:
            for row in csv.DictReader(raw):
                if (row["batsman"] in cls.rows and row["bowler"] in BOWLERS
                        and 7 <= int(row["over"]) <= 15 and row["is_super_over"] == "0"):
                    cls.rows[row["batsman"]].append(row)

    def test_kohli_order_survives_each_omission_and_both_innings(self):
        rows = self.rows["V Kohli"]
        self.assertAlmostEqual(float(gap(rows)), 39.37, places=2)
        for inning, expected in [("1", 44.29), ("2", 37.93)]:
            subset = [r for r in rows if r["inning"] == inning]
            self.assertAlmostEqual(float(gap(subset)), expected, places=2)
        checks = omissions(rows)
        self.assertEqual(len(checks), 21)
        self.assertAlmostEqual(float(min(checks.values())), 30.57, places=2)
        self.assertAlmostEqual(float(max(checks.values())), 48.63, places=2)

    def test_only_match_410_reverses_the_watson_order(self):
        rows = self.rows["SR Watson"]
        checks = omissions(rows)
        self.assertEqual(len(checks), 14)
        self.assertEqual([key for key, value in checks.items() if value >= 0], ["410"])
        self.assertEqual(rate(rows, "A Mishra"), Fraction(5100, 46))
        self.assertEqual(rate(rows, "A Mishra", "410"), rate(rows, "A Mishra"))
        self.assertEqual(rate(rows, "RA Jadeja"), Fraction(5700, 44))
        self.assertEqual(rate(rows, "RA Jadeja", "410"), Fraction(4000, 37))
        self.assertAlmostEqual(float(checks["410"]), 2.76, places=2)
