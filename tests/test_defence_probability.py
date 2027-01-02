"""Check the next-bowler benchmark independently of random draws and JavaScript."""

import csv
import json
from functools import cache
from math import sqrt
from pathlib import Path
from statistics import mean
from unittest import TestCase


DOCS = Path(__file__).resolve().parents[1] / "docs"


def blend(events, prior, weight):
    counts = {(runs, legal, out): n for runs, legal, out, n in events}
    total = sum(counts.values()) + weight
    return {event: (counts.get(event, 0) + weight * prior.get(event, 0)) / total
            for event in counts.keys() | prior.keys()}


def defence_probabilities(match, after, bowler):
    """Sum the model's event probabilities from the same over-end score twice."""
    history = match["history"]
    league = blend(history["league"], {}, 0)
    bat = blend(history["bat"], league, 120)
    team = blend(history["bowl"], league, 120)
    player = next(p for p in match["priorBowlers"] if p["name"] == bowler)
    selected = blend(player["events"], team, 60)
    start = match["overs"][after - 15]
    balls_left = 120 - start["balls"]

    def outcomes(bowling):
        return [(*event, (bat[event] + bowling[event]) / 2) for event in league]

    usual, chosen = outcomes(team), outcomes(selected)

    @cache
    def defend(need, balls, wickets, use_player):
        if need <= 1:  # Even a regulation tie rules out an outright defence.
            return 0.0
        if not balls or not wickets:
            return 1.0
        if use_player and balls == balls_left - 6:
            return defend(need, balls, wickets, False)
        events = chosen if use_player else usual
        # Every illegal delivery in the data scores at least one run, so
        # even when balls stays fixed the state moves towards termination.
        return sum(p * defend(need - runs, balls - legal, wickets - out, use_player)
                   for runs, legal, out, p in events)

    state = match["target"] - start["runs"], balls_left, 10 - start["wickets"]
    return defend(*state, False), defend(*state, True)


class TestDefenceProbability(TestCase):
    def test_exact_scores_and_simulated_win_counts(self):
        # test_replay_history.py reconciles these earlier histograms to raw deliveries.
        script = (DOCS / "team-data.js").read_text(encoding="utf-8")
        season = json.loads(script[script.index("{"):script.rindex("}") + 1])["2025"]
        matches = {row["match_id"]: row for row in season["chaseReplay"]}
        with (DOCS / "bowler-replay.csv").open(encoding="utf-8", newline="") as source:
            scored = [row for row in csv.DictReader(source) if row["status"] == "scored"]
        self.assertEqual(len(scored), 15)
        team_loss, player_loss = [], []
        for row in scored:
            match = matches[int(row["match_id"])]
            team, player = defence_probabilities(match, int(row["after"]), row["bowler"])
            defended = match["result"] == "first"
            team_loss.append((team - defended) ** 2)
            player_loss.append((player - defended) ** 2)
            trials = int(row["trials"])
            self.assertEqual(trials, 5000)
            for column, p in (("team_wins", team), ("bowler_wins", player)):
                with self.subTest(match=row["match_id"], column=column):
                    # Allow four binomial standard errors plus one draw near 0 or 1.
                    tolerance = 4 * sqrt(p * (1 - p) / trials) + 1 / trials
                    self.assertAlmostEqual(int(row[column]) / trials, p, delta=tolerance)

        self.assertAlmostEqual(mean(team_loss), 0.1017056711, places=9)
        self.assertAlmostEqual(mean(player_loss), 0.1042123481, places=9)
        gaps = [player - team for player, team in zip(player_loss, team_loss)]
        without_one = [(sum(gaps) - gap) / (len(gaps) - 1) for gap in gaps]
        self.assertAlmostEqual(min(without_one), 0.0014304626, places=9)
        self.assertAlmostEqual(max(without_one), 0.0029234411, places=9)
