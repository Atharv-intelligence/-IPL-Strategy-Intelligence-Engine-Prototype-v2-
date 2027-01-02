"""Reconcile SQLite's replay decisions with the data shipped to the browser."""

import json
import sqlite3
from collections import Counter
from contextlib import closing
from pathlib import Path
from unittest import TestCase

from analytics.bowling_check import QUERY, SCHEMA, load_season


class TestBowlingCheck(TestCase):
    @classmethod
    def setUpClass(cls):
        def index(earlier):
            rows = db.execute(QUERY, {"earlier": earlier}).fetchall()
            by_key = {(r["match_id"], r["after_over"], r["bowler"]): r for r in rows}
            if len(rows) != len(by_key):
                raise AssertionError("A score contains duplicate bowler rows.")
            return by_key

        with closing(sqlite3.connect(":memory:")) as db:
            db.row_factory = sqlite3.Row
            load_season(db)
            cls.by_key = index(False)
            cls.earlier = index(True)
        path = Path(__file__).resolve().parents[1] / "docs" / "team-data.js"
        script = path.read_text(encoding="utf-8")
        cls.season = json.loads(script[script.index("{"):script.rindex("}") + 1])["2025"]

    def check_replays(self, rows, earlier):
        expected = set()
        for replay in self.season["chaseReplay"]:
            side = replay["first"]
            players = replay["priorBowlers"] if earlier else self.season["teams"][side]["bowlers"][1][2]
            pool = [p for p in players if p["balls"] >= 24 and p["matches"] >= 3]
            # Each name in a shared over uses one slot. Stop before the finish.
            used = Counter(name for over in replay["openingBowlers"] for name in over)
            for after, point in enumerate(replay["overs"][:-1], start=15):
                used.update(point["bowlers"])
                for player in pool or [None]:
                    name = player["name"] if player else None
                    key = replay["match_id"], after, name
                    expected.add(key)
                    row = rows[key]
                    self.assertEqual((row["defending"], row["target"], row["runs"], row["wickets"]),
                                     (side, replay["target"], point["runs"], point["wickets"]), key)
                    self.assertEqual((row["date"], row["prior"]), (replay["date"], replay["prior"]), key)
                    if player is None:
                        self.assertEqual(row["status"], "no sample")
                        self.assertIsNone(row["direct_weight"])
                        continue
                    previous = name in point["bowlers"]
                    if not used[name]:
                        status = "unseen"
                    elif used[name] == 4:
                        status = "both" if previous else "quota"
                    else:
                        status = "previous" if previous else "available"
                    events = player["events"]
                    with self.subTest(key=key):
                        self.assertEqual((row["used"], row["previous"], row["status"]),
                                         (used[name], previous, status))
                        self.assertEqual(
                            (row["matches"], row["balls"], row["charged_runs"], row["credited_wickets"]),
                            (player["matches"], player["balls"], player["runs"], player["wickets"]),
                        )
                        self.assertEqual(row["deliveries"], sum(n for _, _, _, n in events))
                        self.assertEqual(row["team_runs"], sum(r * n for r, _, _, n in events))
                        self.assertEqual(row["team_wickets"], sum(w * n for _, _, w, n in events))
                        if status == "available":
                            n = row["deliveries"]
                            self.assertAlmostEqual(row["direct_weight"], 0.5 - 30 / (60 + n))
                        else:
                            self.assertIsNone(row["direct_weight"])
        self.assertEqual(set(rows), expected)
        self.assertEqual(len({(match, after) for match, after, _ in expected}), 223)

    def test_every_replay_score_and_bowler_matches_the_browser(self):
        self.check_replays(self.by_key, earlier=False)
        self.assertEqual(len(self.by_key), 603)
        self.assertEqual(Counter(r["status"] for r in self.by_key.values()), {
            "available": 318, "unseen": 73, "previous": 72, "quota": 81, "both": 59,
        })

    def test_earlier_history_keeps_active_scores_even_without_qualifying_bowlers(self):
        self.check_replays(self.earlier, earlier=True)
        self.assertEqual(Counter(r["status"] for r in self.earlier.values()), {
            "available": 70, "unseen": 35, "previous": 14, "quota": 21, "both": 16, "no sample": 145,
        })
        available = Counter((match, after) for (match, after, _), row in self.earlier.items()
                            if row["status"] == "available")
        self.assertEqual(Counter(available.values()), {1: 31, 2: 18, 3: 1})
        self.assertEqual(available[1473511, 15], 3)
        self.assertEqual(self.earlier[1473479, 18, "B Kumar"]["status"], "both")
        self.assertNotIn((1473479, 18, "JR Hazlewood"), self.earlier)
        self.assertIn((1473450, 15, None), self.earlier)
        self.assertFalse(any(key[:2] == (1473450, 19) for key in self.earlier))

    def test_rajasthan_chase_separates_workload_and_scoreboard_events(self):
        def status(after, name):
            return self.by_key[1473479, after, name]["status"]

        self.assertEqual(status(17, "JR Hazlewood"), "previous")
        self.assertEqual(status(18, "B Kumar"), "both")
        self.assertEqual(status(18, "JR Hazlewood"), "available")
        self.assertEqual(status(19, "B Kumar"), "quota")
        self.assertEqual(status(19, "JR Hazlewood"), "both")
        dayal = self.by_key[1473479, 18, "Yash Dayal"]
        self.assertEqual((dayal["runs"], dayal["wickets"], dayal["target"]), (188, 5, 206))
        self.assertEqual((dayal["charged_runs"], dayal["credited_wickets"]), (64, 3))
        self.assertEqual((dayal["team_runs"], dayal["team_wickets"]), (67, 4))
        self.assertEqual(f"{dayal['direct_weight']:.1%}", "19.1%")

    def test_finishing_a_split_over_consumes_a_slot(self):
        # Avesh Khan shared over six with Akash Singh, then bowled 8, 14 and 19.
        before = self.by_key[1473502, 15, "Avesh Khan"]
        after = self.by_key[1473502, 19, "Avesh Khan"]
        self.assertEqual((before["used"], before["status"]), (3, "available"))
        self.assertEqual((after["used"], after["status"]), (4, "both"))

    def test_date_cutoff_and_extras_at_the_sample_boundary(self):
        with closing(sqlite3.connect(":memory:")) as db:
            db.row_factory = sqlite3.Row
            db.executescript(SCHEMA)
            # Games 10 and 11 share a day. Both have just nine prior matches.
            db.executemany("INSERT INTO fixtures VALUES (?, ?, 160, 20, '', 'first')",
                           [(i, f"2025-04-{10 if i == 11 else i:02d}") for i in range(1, 13)])

            def ball(match, over, bowler, *, runs=0, wide=0, no_ball=0, out="", kind="", super_over=0):
                db.execute("INSERT INTO deliveries VALUES (?, 2, ?, ?, 'A', ?, 'B', 0, ?, ?, ?, ?, ?)",
                           (match, super_over, over, bowler, wide, no_ball, runs, out, kind))

            for match in (10, 11, 12):
                for over in range(1, 16):
                    for _ in range(6):
                        ball(match, over, "X" if over == 1 else f"P{over % 5}")
            for match in (1, 2, 3):
                for _ in range(6):
                    ball(match, 16, "X")
            for _ in range(5):
                ball(3, 18, "X")
            ball(3, 18, "X", runs=2, out="C", kind="run out")
            ball(3, 18, "X", runs=5, wide=5)
            ball(3, 18, "X", runs=1, wide=1, out="B", kind="stumped")
            ball(3, 18, "X", runs=1, no_ball=1)
            ball(3, 18, "X", runs=6, super_over=1)
            row, = db.execute(QUERY, {"earlier": False})
            self.assertEqual((row["match_id"], row["after_over"], row["status"]), (12, 15, "available"))
            self.assertEqual((row["matches"], row["balls"], row["deliveries"]), (3, 24, 27))
            self.assertEqual((row["charged_runs"], row["team_runs"]), (7, 9))
            self.assertEqual((row["credited_wickets"], row["team_wickets"]), (1, 2))

            # Same-day, future and nonstandard games must not push X over
            # the cutoff or alter his earlier figures.
            db.executemany("INSERT INTO fixtures VALUES (?, ?, 160, ?, ?, ?)", [
                (13, "2025-04-12", 20, "", "first"),
                (14, "2025-04-06", 19, "", "first"),
                (15, "2025-04-06", 20, "D/L", "second"),
                (16, "2025-04-06", 20, "", "no result"),
                (17, "2025-04-13", 20, "", "first"),
            ])
            for game in range(12, 18):
                ball(game, 16, "X", runs=4)
            earlier, = db.execute(QUERY, {"earlier": True})
            self.assertEqual(dict(earlier), dict(row))
            full, = db.execute(QUERY, {"earlier": False})
            self.assertEqual((full["matches"], full["balls"]), (9, 30))
            db.execute("UPDATE deliveries SET wide_runs = 2 WHERE match_id = 3 AND total_runs = 2")
            empty, = db.execute(QUERY, {"earlier": True})
            self.assertEqual((empty["match_id"], empty["after_over"], empty["status"]), (12, 15, "no sample"))
