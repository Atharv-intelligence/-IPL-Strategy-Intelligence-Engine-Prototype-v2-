"""Check the final's chase preset against the bundled match and delivery files."""

import csv
import gzip
import json
from pathlib import Path
from unittest import TestCase


ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
FINAL = "1473511"


def score(rows):
    runs = sum(int(r["total_runs"]) for r in rows)
    wickets = sum(
        bool(r["player_dismissed"]) and r["dismissal_kind"] not in ("retired hurt", "retired not out")
        for r in rows
    )
    balls = sum(int(r["wide_runs"]) == int(r["noball_runs"]) == 0 for r in rows)
    return runs, wickets, balls


class TestFinalCheckpoint(TestCase):
    def test_2025_final_after_fifteen_overs(self):
        with (RAW / "match_index.csv").open(encoding="utf-8", newline="") as stream:
            fixture, = (r for r in csv.DictReader(stream) if r["match_id"] == FINAL)
        self.assertEqual((fixture["season"], fixture["date"]), ("2025", "2025-06-03"))
        first, second = "Royal Challengers Bengaluru", "Punjab Kings"
        self.assertEqual((fixture["team1"], fixture["team2"]), (first, second))
        with gzip.open(RAW / "deliveries_2018_2025.csv.gz", "rt", encoding="utf-8", newline="") as stream:
            rows = [r for r in csv.DictReader(stream) if r["match_id"] == FINAL and r["is_super_over"] == "0"]
        self.assertEqual(
            {(r["inning"], r["batting_team"], r["bowling_team"]) for r in rows},
            {("1", first, second), ("2", second, first)},
        )
        opening = score([r for r in rows if r["inning"] == "1"])
        self.assertEqual(opening, (190, 9, 120))
        chase = [r for r in rows if r["inning"] == "2"]
        scores = [score([r for r in chase if int(r["over"]) <= over]) for over in range(15, 21)]
        self.assertEqual(scores, [
            (119, 4, 90), (136, 4, 96), (144, 6, 102),
            (149, 7, 108), (162, 7, 114), (184, 7, 120),
        ])
        checkpoint = scores[0]
        target = opening[0] + 1
        self.assertEqual((target, target - checkpoint[0], 120 - checkpoint[2]), (191, 72, 30))
        self.assertEqual(score([r for r in chase if int(r["over"]) > 15]), (65, 3, 30))
        script = (ROOT / "docs" / "team-data.js").read_text(encoding="utf-8")
        seasons = json.loads(script.strip().removeprefix("const teamSeasons = ").removesuffix(";"))
        self.assertEqual(seasons["2025"].get("finalChase"), {
            "matchId": int(FINAL), "first": first, "second": second, "target": target,
            "overs": [
                {"balls": balls, "runs": runs, "wickets": wickets}
                for runs, wickets, balls in scores
            ],
        }, "Rebuild the final chase with python -m analytics.build_demo")
