from collections import Counter, defaultdict
from unittest import TestCase

import pandas as pd

from analytics.preprocessing import MATCH_PATH, load_data
from analytics.team_profiles import export_profiles, profiles_from_rows, team_deliveries


class TestTeamAccounting(TestCase):
    def test_joint_events_and_missing_innings(self):
        matches = pd.DataFrame([dict(
            match_id=1, season=2025, date="2025-06-03", venue="Ground", team1="A", team2="B",
        )])
        common = dict(
            match_id=1, batting_team="A", bowling_team="B", inning=1, is_super_over=0,
            over=6, wide_runs=0, noball_runs=0, batsman="X", bowler="Q", batsman_runs=0, total_runs=0,
        )
        deliveries = pd.DataFrame([dict(common, **event) for event in [
            dict(bowler="P", wide_runs=1, total_runs=1, player_dismissed="X", dismissal_kind="stumped"),
            dict(noball_runs=1, batsman_runs=4, total_runs=5),
            dict(total_runs=2, bye_runs=2),
            dict(player_dismissed="Y", dismissal_kind="run out"),
            dict(player_dismissed="X", dismissal_kind="retired hurt"),
            dict(over=7, player_dismissed="Z", dismissal_kind="retired out"),
            dict(over=15, total_runs=1, legbye_runs=1),
            dict(over=16, total_runs=1, batsman_runs=1),
            dict(inning=3, is_super_over=1, total_runs=6),
        ]])
        season = export_profiles(deliveries, matches)["2025"]
        self.assertEqual(season["fixtures"], {"1": ["2025-06-03", "A", "B"]})
        self.assertEqual(season["league"], season["teams"]["A"]["bat"])
        self.assertEqual(season["league"], season["teams"]["B"]["bowl"])
        powerplay, middle, death = season["league"][0]
        self.assertEqual(powerplay, {
            "matches": 1, "balls": 3, "runs": 8, "wickets": 2, "dots": 2,
            "events": [[0, 1, 0, 1], [0, 1, 1, 1], [1, 0, 1, 1], [2, 1, 0, 1], [5, 0, 0, 1]],
        })
        self.assertEqual(middle["events"], [[0, 1, 1, 1], [1, 1, 0, 1]])
        self.assertEqual(death["events"], [[1, 1, 0, 1]])
        empty = {"matches": 0, "balls": 0, "runs": 0, "wickets": 0, "dots": 0, "events": []}
        self.assertEqual(season["league"][1], [empty] * 3)
        self.assertEqual(season["teams"]["A"]["bowl"], [[empty] * 3] * 2)
        self.assertEqual(season["teams"]["A"]["bowlers"], [[[], [], []], [[], [], []]])
        options = season["teams"]["B"]["bowlers"]
        self.assertEqual(options[0][0], [
            dict(name="Q", matches=1, balls=3, runs=5, wickets=0, dots=2, games=[[1, 3, 5, 0]]),
            dict(name="P", matches=1, balls=0, runs=1, wickets=1, dots=0, games=[[1, 0, 1, 1]]),
        ])
        self.assertEqual(options[0][1], [
            dict(name="Q", matches=1, balls=2, runs=0, wickets=0, dots=1, games=[[1, 2, 0, 0]]),
        ])
        self.assertEqual(options[1], [[], [], []])
        # Move the same spells to a chase. A wide-only spell still has one
        # recorded outcome, and a run-out costs the team a wicket.
        chase = export_profiles(deliveries.assign(inning=2), matches)["2025"]
        q, p = chase["teams"]["B"]["bowlers"][1][0]
        self.assertEqual((p["balls"], p["events"]), (0, [[1, 0, 1, 1]]))
        self.assertEqual((q["runs"], q["wickets"]), (5, 0))
        self.assertEqual(q["events"], [[0, 1, 0, 1], [0, 1, 1, 1], [2, 1, 0, 1], [5, 0, 0, 1]])
        with self.assertRaisesRegex(ValueError, "Missing bowler"):
            export_profiles(deliveries.assign(bowler=None), matches)

    def test_games_are_ordered_by_match_id_and_only_exported_for_the_dashboard(self):
        matches = pd.DataFrame([
            dict(match_id=i, season=2025, date=f"2025-05-{i:02d}", venue="Ground", team1="B", team2="A")
            for i in (12, 2, 8)
        ])
        deliveries = pd.DataFrame([
            dict(match_id=i, batting_team="A", bowling_team="B", inning=1, is_super_over=0,
                 over=18, wide_runs=0, noball_runs=0, batsman="X", bowler="P", batsman_runs=runs,
                 total_runs=runs, player_dismissed=None, dismissal_kind=None)
            for i, runs in [(12, 4), (2, 1), (12, 2)]
        ])
        season = export_profiles(deliveries, matches)["2025"]
        self.assertEqual(season["fixtures"], {
            "2": ["2025-05-02", "B", "A"], "12": ["2025-05-12", "B", "A"],
        })
        self.assertEqual(season["teams"]["B"]["bowlers"][0][2][0]["games"],
                         [[2, 1, 1, 0], [12, 2, 6, 0]])
        history = profiles_from_rows(team_deliveries(deliveries, matches))["2025"]
        self.assertNotIn("fixtures", history)
        self.assertNotIn("bowlers", history["teams"]["B"])


class TestTeamProfiles(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.deliveries = load_data()
        cls.matches = pd.read_csv(MATCH_PATH)
        cls.profiles = export_profiles(cls.deliveries, cls.matches)

    def test_every_histogram_and_bowling_option_against_raw_rows(self):
        years = self.matches.set_index("match_id")["season"].astype(str).to_dict()
        events = defaultdict(Counter)
        games = defaultdict(set)
        options = defaultdict(lambda: defaultdict(lambda: defaultdict(Counter)))
        defending = defaultdict(Counter)
        for row in self.deliveries.itertuples(index=False):
            if row.is_super_over:
                continue
            phase = 0 if row.over <= 6 else 1 if row.over <= 15 else 2
            wicket = pd.notna(row.player_dismissed) and row.dismissal_kind not in ("retired hurt", "retired not out")
            event = (row.total_runs, int(not (row.wide_runs or row.noball_runs)), int(wicket))
            side = (years[row.match_id], row.bowling_team, row.inning - 1, phase)
            if row.inning == 2:
                defending[side, row.bowler][event] += 1
            counts = options[side][row.bowler][row.match_id]
            counts["balls"] += event[1]
            counts["runs"] += row.batsman_runs + row.wide_runs + row.noball_runs
            counts["wickets"] += row.dismissal_kind in {
                "bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket",
            }
            counts["dots"] += event[1] and row.total_runs == 0
            for role, name in [("league", None), ("bat", row.batting_team), ("bowl", row.bowling_team)]:
                key = (years[row.match_id], name, role, row.inning - 1, phase)
                events[key][event] += 1
                games[key].add(row.match_id)

        self.assertEqual(len(defending), 4303)
        self.assertEqual(sum(sum(h.values()) for h in defending.values()), 133903)
        for year, season in self.profiles.items():
            fixtures = self.matches.loc[self.matches.season.eq(int(year))]
            self.assertEqual(season["fixtures"], {
                str(g.match_id): [g.date, g.team1, g.team2] for g in fixtures.itertuples(index=False)
            })
            groups = [(None, "league", season["league"])]
            for name, team in season["teams"].items():
                groups.extend((name, role, team[role]) for role in ("bat", "bowl"))
                for i, phases in enumerate(team["bowlers"]):
                    for p, records in enumerate(phases):
                        key = (year, name, i, p)
                        expected = []
                        for bowler, spells in options.pop(key, {}).items():
                            totals = Counter()
                            detail = []
                            for match_id, spell in sorted(spells.items()):
                                totals.update(spell)
                                detail.append([match_id, spell["balls"], spell["runs"], spell["wickets"]])
                            record = dict(name=bowler, matches=len(spells), games=detail, **totals)
                            if i == 1:
                                hist = defending.pop((key, bowler))
                                record["events"] = [[*e, n] for e, n in sorted(hist.items())]
                            expected.append(record)
                        expected.sort(key=lambda x: (-x["balls"], x["name"]))
                        self.assertEqual(records, expected, key)
            for name, role, innings in groups:
                for i, phases in enumerate(innings):
                    for p, profile in enumerate(phases):
                        key = (year, name, role, i, p)
                        expected = [[*e, n] for e, n in sorted(events.pop(key, {}).items())]
                        self.assertEqual(profile["events"], expected, key)
                        self.assertEqual(profile["matches"], len(games[key]), key)
        self.assertFalse(events)
        self.assertFalse(options)
        self.assertFalse(defending)

    def test_2025_bengaluru_batting_first_then_defending_against_punjab(self):
        teams = self.profiles["2025"]["teams"]
        bengaluru = teams["Royal Challengers Bengaluru"]
        punjab = teams["Punjab Kings"]

        def runs_and_balls(phases):
            return [(p["runs"], p["balls"]) for p in phases]

        self.assertEqual(runs_and_balls(bengaluru["bat"][0]), [(449, 288), (589, 426), (414, 210)])
        self.assertEqual(runs_and_balls(punjab["bowl"][0]), [(345, 252), (552, 372), (341, 176)])
        self.assertEqual(runs_and_balls(punjab["bat"][1]), [(365, 252), (570, 361), (267, 141)])
        self.assertEqual(runs_and_balls(bengaluru["bowl"][1]), [(393, 288), (642, 415), (346, 184)])
        death = bengaluru["bowlers"][1][2]
        self.assertIn(dict(name="Yash Dayal", matches=5, balls=35, runs=64, wickets=3, dots=6, games=[
            [1473458, 6, 11, 0], [1473461, 5, 23, 0], [1473479, 6, 4, 1],
            [1473489, 12, 23, 1], [1473511, 6, 3, 1],
        ], events=[
            [0, 1, 0, 3], [0, 1, 1, 3], [1, 1, 0, 18], [1, 1, 1, 1], [2, 1, 0, 5],
            [4, 1, 0, 2], [5, 0, 0, 1], [6, 1, 0, 3], [7, 0, 0, 1],
        ]), death)
        self.assertIn(dict(name="JR Hazlewood", matches=5, balls=47, runs=89, wickets=5, dots=19, games=[
            [1473445, 12, 15, 1], [1473451, 5, 20, 0], [1473458, 6, 9, 1],
            [1473479, 12, 7, 3], [1473511, 12, 38, 0],
        ], events=[
            [0, 1, 0, 14], [0, 1, 1, 5], [1, 0, 0, 2], [1, 1, 0, 14], [4, 1, 0, 5], [6, 1, 0, 9],
        ]), death)
