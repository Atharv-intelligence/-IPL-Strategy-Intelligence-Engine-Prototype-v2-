"""Independently reproduce the case study from raw CSV without the app or pandas."""

import csv
import gzip
from collections import Counter
from fractions import Fraction
from pathlib import Path
from unittest import TestCase


RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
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
        cls.faced = Counter()
        cls.runs = 0
        for name, reader in [("deliveries (2).csv", open), ("deliveries_2018_2025.csv.gz", gzip.open)]:
            with reader(RAW / name, "rt", encoding="utf-8", newline="") as raw:
                for row in csv.DictReader(raw):
                    batter = row["batsman"]
                    if batter not in cls.rows or row["is_super_over"] != "0" or not 7 <= int(row["over"]) <= 15:
                        continue
                    if batter == "V Kohli":
                        cls.faced[row["bowler"]] += int(row["wide_runs"]) == 0
                        cls.runs += int(row["batsman_runs"])
                    if row["bowler"] in BOWLERS:
                        cls.rows[batter].append(row)

    def test_kohli_pair_and_all_bowler_reference(self):
        self.assertEqual(self.faced.most_common(2), [("RA Jadeja", 134), ("A Mishra", 93)])
        self.assertEqual((self.runs, sum(self.faced.values())), (4037, 3233))
        self.assertEqual(rate(self.rows["V Kohli"], "RA Jadeja"), Fraction(14000, 134))
        self.assertEqual(rate(self.rows["V Kohli"], "A Mishra"), Fraction(12700, 93))

    def test_kohli_order_survives_each_omission_and_both_innings(self):
        rows = self.rows["V Kohli"]
        self.assertAlmostEqual(float(gap(rows)), 32.08, places=2)
        for inning, expected in [("1", 32.71), ("2", 37.11)]:
            subset = [r for r in rows if r["inning"] == inning]
            self.assertAlmostEqual(float(gap(subset)), expected, places=2)
        checks = omissions(rows)
        self.assertEqual(len(checks), 34)
        self.assertAlmostEqual(float(min(checks.values())), 24.09, places=2)
        self.assertAlmostEqual(float(max(checks.values())), 39.71, places=2)

    def test_only_matches_410_and_533_reverse_the_watson_order(self):
        rows = self.rows["SR Watson"]
        checks = omissions(rows)
        self.assertEqual(len(checks), 18)
        self.assertEqual({key for key, value in checks.items() if value >= 0}, {"410", "533"})
        self.assertEqual(rate(rows, "A Mishra"), Fraction(7900, 67))
        self.assertEqual(rate(rows, "RA Jadeja"), Fraction(5700, 44))
        for match, expected in [("410", Fraction(4000, 37)), ("533", Fraction(3800, 33))]:
            self.assertEqual(rate(rows, "RA Jadeja", match), expected)
            self.assertEqual(rate(rows, "A Mishra", match), rate(rows, "A Mishra"))
            self.assertGreater(checks[match], 0)
