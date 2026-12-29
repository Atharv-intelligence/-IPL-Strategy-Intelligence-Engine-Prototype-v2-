"""Test 2025 target attainment after 15 overs using only earlier match dates."""

import argparse
import json
import subprocess

import pandas as pd

from analytics.preprocessing import MATCH_PATH, RECENT_PATH, load_data
from analytics.simulator_backtest import ROOT, schedule
from analytics.team_profiles import profiles_from_rows


TARGETS = MATCH_PATH.with_name("chase_targets_2025.csv")
EXPORT = ROOT / "docs" / "chase-replay.csv"
TRIALS = 5000

# The simulator falls back to league frequencies when both team samples are empty.
# The two scenarios share the same score, target, seed and number of trials.
REPLAY = """
const {simulate} = require('./docs/simulator.js');
const days = JSON.parse(require('node:fs').readFileSync(0, 'utf8'));
const empty = {bat: [[], []], bowl: [[], []]};
const results = days.flatMap(({season, games}) => games.map(game => {
  const {id, first, second, target, runs, wickets} = game;
  const league = {league: season.league, teams: {[first]: empty, [second]: empty}};
  const options = {seed: 2025, trials: game.trials, target, start: {runs, wickets, balls: 90}};
  const wins = data => simulate(data, first, second, options).secondWins;
  return {match_id: id, team_wins: wins(season), league_wins: wins(league)};
}));
console.log(JSON.stringify(results));
"""


def standard_games(deliveries, matches, targets):
    """Check official targets and regulation outcomes before constructing folds."""
    rows, complete, incomplete = schedule(deliveries, matches)
    targets = targets.set_index("match_id")
    if not targets.index.is_unique or set(targets.index) != set(complete.index) | set(incomplete.index):
        raise ValueError("Each 2025 match needs one chase metadata row.")
    decided = targets.loc[targets.result.ne("no result")]
    if (decided[["target_runs", "target_overs"]].isna().any().any()
            or not decided.result.isin(["first", "second", "tie"]).all()):
        raise ValueError("Missing target or invalid regulation result.")
    eligible = decided.loc[decided.target_overs.eq(20) & decided.method.fillna("").eq("")]
    if not eligible.index.isin(complete.index).all():
        raise ValueError("A standard chase has no complete first innings.")
    games = complete.loc[complete.index.isin(eligible.index)].join(eligible)
    if not games.target_runs.eq(games.total + 1).all():
        raise ValueError("A standard target disagrees with the first-innings score.")

    chase = rows.loc[rows.inning.eq(2) & rows.match_id.isin(games.index)]

    def totals(frame):
        return frame.groupby("match_id").agg(
            runs=("total_runs", "sum"), wickets=("team_wicket", "sum"), balls=("legal", "sum"),
        )

    games = games[["date", "bat", "bowl", "target_runs", "result"]].rename(
        columns={"bat": "first", "bowl": "second", "target_runs": "target"}
    )
    games["target"] = games.target.astype(int)
    games = games.join(totals(chase).add_prefix("end_")).join(totals(chase.loc[chase.over.le(15)]))
    if games.isna().any().any():
        raise ValueError("A standard fixture is missing its chase.")
    reached = games.end_runs.ge(games.target)
    tied = games.end_runs.eq(games.target - 1)
    if not (reached | games.end_balls.eq(120) | games.end_wickets.eq(10)).all():
        raise ValueError("Incomplete chase in the standard fixtures.")
    if not (reached.eq(games.result.eq("second")) & tied.eq(games.result.eq("tie"))).all():
        raise ValueError("The regulation result disagrees with the deliveries.")
    games["active"] = games.runs.lt(games.target) & games.wickets.lt(10)
    if not games.loc[games.active, "balls"].eq(90).all():
        raise ValueError("Expected 90 legal balls at the end of over 15.")
    return rows.loc[rows.match_id.isin(games.index)], games


def prepare(rows, games):
    """Keep observed outcomes outside the inputs passed to the browser engine."""
    days, observed = [], []
    for date, group in games.groupby("date"):
        past = games.loc[games.date.lt(date)]
        today = group.loc[group.active]
        if len(past) < 10 or today.empty:
            continue
        history = rows.loc[rows.match_id.isin(past.index)]
        season = profiles_from_rows(history)["2025"]
        inputs = today[["first", "second", "target", "runs", "wickets"]].assign(
            id=today.index, trials=TRIALS,
        )
        days.append({"season": season, "games": inputs.to_dict("records")})
        observed.append(today.assign(prior=len(past), prior_wins=int(past.result.eq("second").sum())))
    if not days:
        raise ValueError("No active chases with ten or more earlier matches.")
    return days, pd.concat(observed).drop(columns=["active", "balls"])


def backtest(days, observed):
    run = subprocess.run(
        ["node", "-e", REPLAY], input=json.dumps(days), text=True, cwd=ROOT,
        capture_output=True, check=True,
    )
    counts = pd.DataFrame(json.loads(run.stdout)).set_index("match_id")
    if not counts.index.is_unique or set(counts.index) != set(observed.index):
        raise ValueError("The simulated matches differ from the scheduled replays.")
    return observed.join(counts).assign(trials=TRIALS)


def losses(results):
    """One binary Brier loss per game. A regulation tie misses the target."""
    estimates = pd.DataFrame({
        "team": results.team_wins / results.trials,
        "league": results.league_wins / results.trials,
        "earlier": results.prior_wins / results.prior,
    })
    return estimates.sub(results.result.eq("second").astype(int), axis=0).pow(2)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", action="store_true", help="Refresh docs/chase-replay.csv")
    args = parser.parse_args()
    rows, games = standard_games(load_data(RECENT_PATH), pd.read_csv(MATCH_PATH), pd.read_csv(TARGETS))
    days, observed = prepare(rows, games)
    try:
        results = backtest(days, observed)
    except FileNotFoundError:
        parser.error("Install Node.js 18 or later to replay the browser engine.")
    except subprocess.CalledProcessError as error:
        parser.error(error.stderr)
    print(f"2025 | {len(games)} standard matches | {len(results)} tests on {len(days)} dates | "
          f"{results.result.eq('second').sum()} targets reached")
    print("Mean Brier score (lower is better)")
    print(losses(results).mean().to_string())
    if args.export:
        results.to_csv(EXPORT, date_format="%Y-%m-%d", lineterminator="\n")


if __name__ == "__main__":
    main()
