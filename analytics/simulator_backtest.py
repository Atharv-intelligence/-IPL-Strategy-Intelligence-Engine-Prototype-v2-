"""Replay first-innings totals in 2025 with only earlier IPL dates available."""

import argparse
import json
import subprocess
from pathlib import Path

import pandas as pd

from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data
from analytics.team_profiles import profiles_from_rows, team_deliveries


ROOT = Path(__file__).resolve().parents[1]
# Keep one implementation of the sampler. No observed scores enter Node.
REPLAY = """
const {simulate} = require('./docs/simulator.js');
const days = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const scores = days.flatMap(({season, games}) => games.map(([bat, bowl]) =>
  simulate(season, bat, bowl, {seed: 2025, trials: 5000}).scores
));
console.log(JSON.stringify(scores));
"""


def schedule(deliveries, matches):
    """Use complete first innings, regardless of what happened in the chase."""
    fixtures = matches.loc[matches.season.eq(2025)]
    rows = team_deliveries(deliveries.loc[deliveries.match_id.isin(fixtures.match_id)], fixtures)
    first = rows.loc[rows.inning.eq(1)].groupby("match_id").agg(
        date=("date", "first"), bat=("batting_team", "first"), bowl=("bowling_team", "first"),
        total=("total_runs", "sum"), balls=("legal", "sum"), wickets=("team_wicket", "sum"),
    )
    if set(first.index) != set(fixtures.match_id):
        raise ValueError("A 2025 fixture has no recorded first innings.")
    first["date"] = pd.to_datetime(first.date, format="%Y-%m-%d", errors="raise")
    complete = first.balls.eq(120) | first.wickets.eq(10)
    return rows, first[complete].sort_values(["date", "match_id"]), first[~complete]


def prepare(rows, completed):
    """Build one frozen profile per date, even for doubleheaders."""
    days, observed = [], []
    for date, games in completed.groupby("date"):
        past = completed.loc[completed.date.lt(date)]
        if len(past) < 10:
            continue
        history = rows.loc[rows.match_id.isin(past.index)]
        season = profiles_from_rows(history)["2025"]
        days.append({"season": season, "games": games[["bat", "bowl"]].values.tolist()})
        # Nearest-rank endpoints match the simulator's percentile definition.
        totals = past.total.sort_values()
        observed.append(games.assign(
            prior=len(past), baseline=totals.median(),
            lo=totals.iloc[(len(past) - 1) // 10],
            hi=totals.iloc[(9 * len(past) - 1) // 10],
        ))
    if not days:
        raise ValueError("At least 10 complete earlier matches are needed for a test date.")
    return days, pd.concat(observed)


def backtest(days, observed):
    run = subprocess.run(
        ["node", "-e", REPLAY], input=json.dumps(days), text=True, cwd=ROOT,
        capture_output=True, check=True,
    )
    scores = json.loads(run.stdout)
    if len(scores) != len(observed):
        raise ValueError("Simulator result count differs from the fixture count.")
    results = observed.copy()
    results[["p10", "median", "p90"]] = scores
    return results


def metrics(results, low, middle, high):
    """Return mean absolute error, inclusive coverage count and mean interval width."""
    return (
        (results.total - results[middle]).abs().mean(),
        results.total.between(results[low], results[high]).sum(),
        (results[high] - results[low]).mean(),
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--matches", action="store_true", help="Show each match, estimate and range")
    args = parser.parse_args()
    rows, completed, excluded = schedule(load_data(RECENT_PATH), pd.read_csv(MATCH_PATH))
    days, observed = prepare(rows, completed)
    try:
        results = backtest(days, observed)
    except FileNotFoundError:
        parser.error("Install Node.js 18 or later to run the browser simulator.")
    except subprocess.CalledProcessError as error:
        parser.error(error.stderr)
    print(f"2025 first innings | {len(excluded)} excluded | "
          f"{len(completed) - len(results)} warm-up | {len(results)} tested")
    for name, fields in [("Simulator", ("p10", "median", "p90")), ("Earlier totals", ("lo", "baseline", "hi"))]:
        error, covered, width = metrics(results, *fields)
        print(f"{name:14} | MAE {error:.2f} runs | P10–P90 covers {covered}/{len(results)} "
              f"| mean width {width:.2f} runs")
    if args.matches:
        print(results.to_string())


if __name__ == "__main__":
    main()
