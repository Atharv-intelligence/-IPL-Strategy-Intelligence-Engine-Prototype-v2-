from pathlib import Path

import pandas as pd


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "raw" / "deliveries (2).csv"
REQUIRED_COLUMNS = {
    "match_id", "over", "batsman", "bowler", "batsman_runs", "wide_runs",
    "noball_runs", "is_super_over", "player_dismissed", "dismissal_kind",
}


def load_data(filepath=DATA_PATH):
    """Read raw deliveries. Derived features such as is_wicket are not inputs."""
    df = pd.read_csv(filepath)
    missing = REQUIRED_COLUMNS.difference(df.columns)
    if missing:
        raise ValueError(f"Delivery data is missing columns: {', '.join(sorted(missing))}")
    return df


def basic_info(df):
    print(df.head())
    print(df.shape)
    print(df.columns)
