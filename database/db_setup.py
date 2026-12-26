"""Rebuild the optional deliveries table from the same seasons as the app."""

import sqlite3
import sys
from contextlib import closing
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from analytics.preprocessing import load_data


if __name__ == "__main__":
    data = load_data()
    with closing(sqlite3.connect(Path(__file__).with_name("database.db"))) as db:
        data.to_sql("deliveries", db, if_exists="replace", index=False)
    print(f"Loaded {len(data):,} deliveries from {data.match_id.nunique():,} matches.")
