"""Reconstruct a 2025 replay's score, bowler options and simulation inputs in SQLite."""

import argparse
import csv
import gzip
import sqlite3
from contextlib import closing
from pathlib import Path


RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
QUERY = Path(__file__).with_name("bowling_options.sql").read_text(encoding="utf-8")
SCHEMA = """
CREATE TEMP TABLE fixtures (
    match_id INTEGER PRIMARY KEY, date TEXT, target_runs INTEGER,
    target_overs INTEGER, method TEXT, result TEXT
);
CREATE TEMP TABLE deliveries (
    match_id INTEGER, inning INTEGER, is_super_over INTEGER, "over" INTEGER,
    bowling_team TEXT, bowler TEXT, batsman TEXT, batsman_runs INTEGER,
    wide_runs INTEGER, noball_runs INTEGER, total_runs INTEGER,
    player_dismissed TEXT, dismissal_kind TEXT
);
"""


def load_season(db):
    """Read the original records without importing app calculations or browser data."""
    with (RAW / "match_index.csv").open(encoding="utf-8", newline="") as source:
        dates = {r["match_id"]: r["date"] for r in csv.DictReader(source) if r["season"] == "2025"}
    with (RAW / "chase_targets_2025.csv").open(encoding="utf-8", newline="") as source:
        targets = list(csv.DictReader(source))
    if len(targets) != len(dates) or {r["match_id"] for r in targets} != dates.keys():
        raise ValueError("Expected one target record for each 2025 fixture.")
    db.executescript(SCHEMA)
    db.executemany("""
        INSERT INTO fixtures VALUES (:match_id, :date, :target_runs, :target_overs, :method, :result)
    """, (dict(row, date=dates[row["match_id"]]) for row in targets))
    with gzip.open(RAW / "deliveries_2018_2025.csv.gz", "rt", encoding="utf-8", newline="") as source:
        db.executemany("""
            INSERT INTO deliveries VALUES (
                :match_id, :inning, :is_super_over, :over, :bowling_team, :bowler, :batsman,
                :batsman_runs, :wide_runs, :noball_runs, :total_runs, :player_dismissed, :dismissal_kind
            )
        """, (row for row in csv.DictReader(source) if row["match_id"] in dates))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--match", type=int, default=1473479, help="2025 replay match ID")
    parser.add_argument("--after", type=int, choices=range(15, 20), default=18, help="Overs completed")
    parser.add_argument("--earlier", action="store_true",
                        help="Use only standard 2025 chases on dates before the selected match")
    args = parser.parse_args()
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        load_season(db)
        rows = [r for r in db.execute(QUERY, vars(args))
                if r["match_id"] == args.match and r["after_over"] == args.after]
    if not rows:
        parser.error("No active replay for this match and over. Check docs/chase-replay.csv.")

    game = rows[0]
    print(f"{args.match} | {game['defending']} defending | {game['runs']}/{game['wickets']} "
          f"after {args.after} | {game['target'] - game['runs']} needed from {6 * (20 - args.after)}")
    if args.earlier:
        print(f"Sample limited to {game['prior']} standard 2025 games before {game['date']}.")
    print("Season sample in overs 16–20 while defending | Figures are runs/wickets")
    if game["bowler"] is None:
        print("No bowler has 24 legal balls across at least three matches. Using the team mix.")
        return
    print(f"{'Bowler':<23} {'Used':>4}  {'Status':<11} {'Matches':>7} {'Legal':>6} "
          f"{'All':>5} {'Bowler':>8} {'Team':>8} {'Weight':>7}")
    for row in rows:
        bowler = f"{row['charged_runs']}/{row['credited_wickets']}"
        team = f"{row['team_runs']}/{row['team_wickets']}"
        weight = "-" if row["direct_weight"] is None else f"{row['direct_weight']:.1%}"
        print(f"{row['bowler']:<23} {row['used']:>2}/4  {row['status']:<11} {row['matches']:>7} "
              f"{row['balls']:>6} {row['deliveries']:>5} {bowler:>8} {team:>8} {weight:>7}")
    print("previous = bowled last over | quota = four overs used | both = both limits | unseen = yet to bowl")
    print("Weight is the selected bowler's direct share of the delivery model for one over.")
    if not any(row["status"] == "available" for row in rows):
        print("No qualifying bowler can return for this over. Using the team mix.")


if __name__ == "__main__":
    main()
