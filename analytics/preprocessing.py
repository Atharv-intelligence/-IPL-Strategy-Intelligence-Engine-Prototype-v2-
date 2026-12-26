from pathlib import Path

import pandas as pd


DATA_PATH = Path(__file__).resolve().parents[1] / "data" / "raw" / "deliveries (2).csv"
RECENT_PATH = DATA_PATH.with_name("deliveries_2018_2025.csv.gz")
MATCH_PATH = DATA_PATH.with_name("match_index.csv")
REQUIRED_COLUMNS = {
    "match_id", "over", "batsman", "bowler", "batsman_runs", "wide_runs",
    "noball_runs", "is_super_over", "player_dismissed", "dismissal_kind",
}


def load_data(filepath=None):
    """Load both IPL extracts by default. Explicit inputs remain single-file reads."""
    if filepath is None:
        original, recent = load_data(DATA_PATH), load_data(RECENT_PATH)
        if not original.columns.equals(recent.columns):
            raise ValueError("Delivery extracts have different columns.")
        if recent["match_id"].isin(original["match_id"]).any():
            raise ValueError("Delivery extracts contain overlapping matches.")
        return pd.concat([original, recent], ignore_index=True)
    df = pd.read_csv(filepath)
    missing = REQUIRED_COLUMNS.difference(df.columns)
    if missing:
        raise ValueError(f"Delivery data is missing columns: {', '.join(sorted(missing))}")
    return df


def with_match_context(deliveries, matches):
    """Attach one fixture to each ball, checking the teams in either batting order."""
    columns = ["match_id", "season", "date", "venue", "team1", "team2"]
    for frame, required in (
        (matches, columns),
        (deliveries, ["match_id", "inning", "batting_team", "bowling_team"]),
    ):
        missing = set(required).difference(frame.columns)
        if missing:
            raise ValueError(f"Missing match fields: {', '.join(sorted(missing))}")
    if matches["match_id"].duplicated().any():
        raise ValueError("Duplicate match ID in the match index.")
    if matches[columns].isna().any().any():
        raise ValueError("Incomplete fixture in the match index.")

    data = deliveries.merge(matches[columns], how="left", on="match_id", validate="many_to_one")
    if data["season"].isna().any():
        raise ValueError("Some delivery IDs are missing from the match index.")
    first, second = data["team1"], data["team2"]
    batting, bowling = data["batting_team"], data["bowling_team"]
    same_teams = (batting.eq(first) & bowling.eq(second)) | (batting.eq(second) & bowling.eq(first))
    if not same_teams.fillna(False).all():
        raise ValueError("Teams in the match index disagree with the deliveries.")
    return data.drop(columns=["team1", "team2"])


def basic_info(df):
    print(df.head())
    print(df.shape)
    print(df.columns)
