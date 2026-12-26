import sqlite3
from contextlib import closing
from io import StringIO
from unittest import TestCase

import pandas as pd

from analytics.feature_engineering import create_phase_feature
from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import load_data
from analytics.sqlite_check import QUERY, load_dataset, load_deliveries


class TestSQLiteMatchups(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = sqlite3.connect(":memory:")
        cls.addClassCleanup(cls.db.close)
        load_dataset(cls.db)

    def test_every_pair_matches_the_app_by_phase_and_inning(self):
        data = create_phase_feature(load_data())
        keys = ["batsman", "bowler"]
        for phase in ("All", "Powerplay", "Middle", "Death"):
            overs = data if phase == "All" else data.loc[data.phase.eq(phase)]
            for inning in (None, 1, 2):
                with self.subTest(phase=phase, inning=inning):
                    sample = overs if inning is None else overs.loc[overs.inning.eq(inning)]
                    pairs = create_matchup_stats(sample)
                    totals = pairs.groupby("batsman")[["runs_scored", "balls_faced"]].transform("sum")
                    balls = totals.balls_faced
                    pairs["reference_rate"] = 100 * totals.runs_scored / balls.where(balls.gt(0))

                    params = dict(batter=None, phase=phase, inning=inning, min_balls=0)
                    actual = pd.read_sql_query(QUERY, self.db, params=params)
                    pd.testing.assert_frame_equal(
                        actual.set_index(keys).sort_index(), pairs.set_index(keys).sort_index(),
                        check_dtype=False, check_exact=True,
                    )

    def test_kohli_cutoff_keeps_all_bowlers_in_the_reference(self):
        params = dict(batter="V Kohli", phase="Middle", inning=None, min_balls=93)
        rows = self.db.execute(QUERY, params).fetchall()
        self.assertEqual([row[1:6] for row in rows], [
            ("RA Jadeja", 19, 140, 134, 3), ("A Mishra", 15, 127, 93, 3),
        ])
        self.assertAlmostEqual(rows[0][-1], 100 * 4037 / 3233)
        params.update(inning=2, min_balls=58)
        chase = self.db.execute(QUERY, params).fetchall()
        self.assertEqual([row[1:6] for row in chase], [("A Mishra", 9, 78, 58, 2)])
        self.assertAlmostEqual(chase[0][-1], 100 * 1871 / 1475)
        params.update(min_balls=59)
        self.assertEqual(self.db.execute(QUERY, params).fetchall(), [])

    def test_wide_only_stumping_has_no_batting_rate(self):
        raw = StringIO(
            "match_id,inning,over,batsman,bowler,batsman_runs,wide_runs,is_super_over,"
            "player_dismissed,dismissal_kind\n"
            "1,1,7,A,B,0,1,0,A,stumped\n"
            "2,1,7,A,B,6,0,1,,\n"
        )
        with closing(sqlite3.connect(":memory:")) as db:
            load_deliveries(db, raw)
            params = dict(batter="A", phase="Middle", inning=1, min_balls=0)
            self.assertEqual(db.execute(QUERY, params).fetchall(), [
                ("A", "B", 1, 0, 0, 1, None, None),
            ])
