"""Reproduce IPL matchups in memory using only the Python standard library."""

import argparse
import csv
import gzip
import sqlite3
from contextlib import closing
from pathlib import Path


DATA = Path(__file__).resolve().parents[1] / "data" / "raw" / "deliveries (2).csv"
RECENT = DATA.with_name("deliveries_2018_2025.csv.gz")
QUERY = Path(__file__).with_name("matchups.sql").read_text(encoding="utf-8")


def load_deliveries(db, *streams):
    """Import raw CSV fields independently of the app's derived features."""
    db.execute("""
        CREATE TEMP TABLE deliveries (
            match_id INTEGER, inning INTEGER, "over" INTEGER,
            batsman TEXT, bowler TEXT, batsman_runs INTEGER,
            wide_runs INTEGER, is_super_over INTEGER,
            player_dismissed TEXT, dismissal_kind TEXT
        )
    """)
    for stream in streams:
        db.executemany("""
            INSERT INTO deliveries VALUES (
                :match_id, :inning, :over, :batsman, :bowler, :batsman_runs,
                :wide_runs, :is_super_over, :player_dismissed, :dismissal_kind
            )
        """, csv.DictReader(stream))


def load_dataset(db):
    """Read both snapshots without unpacking the second CSV on disk."""
    with (
        DATA.open(encoding="utf-8", newline="") as original,
        gzip.open(RECENT, "rt", encoding="utf-8", newline="") as recent,
    ):
        load_deliveries(db, original, recent)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--batter", default="V Kohli")
    parser.add_argument("--phase", choices=["All", "Powerplay", "Middle", "Death"], default="Middle")
    parser.add_argument("--inning", type=int, choices=[1, 2], help="1 bats first, 2 chases. Omit for both.")
    parser.add_argument("--min-balls", type=int, default=24)
    args = parser.parse_args()
    if args.min_balls < 1:
        parser.error("--min-balls must be positive")

    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        load_dataset(db)
        rows = db.execute(QUERY, vars(args)).fetchall()

    if not rows:
        print("No qualifying bowlers. Check the batter name, filters and minimum balls.")
        return
    print(f"{args.batter} | {args.phase} | innings {args.inning or 'both'} | {args.min_balls}+ balls")
    print(f"Strike rate against all bowlers in this selection: {rows[0]['reference_rate']:.2f}")
    print(f"{'Bowler':<24} {'Matches':>7} {'Runs':>5} {'Balls':>6} {'Dismissals':>11} {'SR':>8}")
    for row in rows:
        print(f"{row['bowler']:<24} {row['matches']:>7} {row['runs_scored']:>5} "
              f"{row['balls_faced']:>6} {row['dismissals']:>11} {row['strike_rate']:>8.2f}")


if __name__ == "__main__":
    main()
