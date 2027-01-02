"""Rebuild the recorded next-over decisions without the browser data or engine."""

from pathlib import Path
from unittest import TestCase

import pandas as pd

from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data


EXPORT = Path(__file__).resolve().parents[1] / "docs" / "bowler-replay.csv"


class TestBowlerReplay(TestCase):
    def test_choices_and_first_eligible_scores_from_deliveries(self):
        targets = pd.read_csv(MATCH_PATH.with_name("chase_targets_2025.csv"), index_col="match_id")
        games = targets.loc[targets.target_overs.eq(20) & targets.method.isna() & targets.result.ne("no result")]
        dates = pd.read_csv(MATCH_PATH, index_col="match_id").loc[games.index, "date"]
        data = load_data(RECENT_PATH)
        chases = data.loc[data.match_id.isin(games.index) & data.inning.eq(2) & data.is_super_over.eq(0)]
        death = chases.loc[chases.over.between(16, 20)]
        expected = []
        for match, chase in chases.groupby("match_id"):
            date = dates[match]
            prior = dates.index[dates < date]
            if len(prior) < 10:
                continue
            team = chase.bowling_team.iloc[0]
            past = death.loc[death.match_id.isin(prior) & death.bowling_team.eq(team)]
            defended = int(chase.total_runs.sum() < games.at[match, "target_runs"] - 1)
            scored = False
            # A delivery in the next over proves the chase was still active.
            # Take its first bowler even if the over was shared or incomplete.
            for over, bowler in chase.loc[chase.over.gt(15)].groupby("over").bowler.first().items():
                after = over - 1
                used = set(chase.loc[chase.over.le(after) & chase.bowler.eq(bowler), "over"])
                spells = past.loc[past.bowler.eq(bowler)]
                balls = int((spells.wide_runs.eq(0) & spells.noball_runs.eq(0)).sum())
                matches = spells.match_id.nunique()
                if not used:
                    status = "unseen"
                elif after in used or len(used) >= 4:
                    status = "limit"
                elif balls < 24 or matches < 3:
                    status = "sample"
                else:
                    status = "later" if scored else "scored"
                    scored = True
                expected.append((match, date, after, bowler, balls, matches, status, defended))

        rows = pd.read_csv(EXPORT)
        self.assertEqual((rows.match_id.nunique(), len(rows)), (55, 223))
        fields = ["match_id", "date", "after", "bowler", "balls", "matches", "status", "defended"]
        self.assertEqual(sorted(rows[fields].itertuples(index=False, name=None)), expected)

    def test_matched_brier_scores_use_one_decision_per_match(self):
        rows = pd.read_csv(EXPORT)
        eligible = rows.status.isin(["scored", "later"])
        counts = ["team_wins", "bowler_wins", "trials"]
        self.assertTrue(rows.loc[~eligible, counts].isna().all().all())
        self.assertTrue(rows.loc[eligible, "trials"].eq(5000).all())
        for col in counts[:2]:
            self.assertTrue(rows.loc[eligible, col].between(0, 5000).all())
        scored = rows.loc[rows.status.eq("scored")]
        self.assertEqual((eligible.sum(), len(scored), scored.match_id.nunique()), (29, 15, 15))
        team = (scored.team_wins / scored.trials - scored.defended) ** 2
        bowler = (scored.bowler_wins / scored.trials - scored.defended) ** 2
        self.assertAlmostEqual(team.mean(), 0.102350968, places=10)
        self.assertAlmostEqual(bowler.mean(), 0.10433329866666667, places=10)
        self.assertEqual(((bowler < team).sum(), (bowler == team).sum()), (7, 1))
