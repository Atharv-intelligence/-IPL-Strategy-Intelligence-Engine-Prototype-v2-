"""Shared out-of-season evaluation for the two delivery experiments."""

import argparse

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

from analytics.feature_engineering import create_phase_feature, regulation_balls
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context


CATEGORIES = ["phase", "batsman", "bowler"]
FEATURES = ["over", *CATEGORIES]
HOLDOUTS = (2017, 2025)


def split_seasons(deliveries, matches, season=HOLDOUTS[-1]):
    """Train on earlier seasons only and test on the entire selected season."""
    if season not in HOLDOUTS:
        raise ValueError(f"Choose a published holdout season from {HOLDOUTS}.")
    data = with_match_context(deliveries, matches)
    if not pd.to_datetime(data["date"]).dt.year.eq(data["season"]).all():
        raise ValueError("Match date and season disagree.")
    data = create_phase_feature(regulation_balls(data.loc[data["season"].le(season)]))
    train = data.loc[data["season"].lt(season)]
    test = data.loc[data["season"].eq(season)]
    if train.empty or test.empty:
        raise ValueError(f"Expected training matches and a {season} test season.")
    expected = set(matches.loc[matches["season"].le(season), "match_id"])
    if set(data["match_id"]) != expected:
        raise ValueError("Some indexed matches have no regulation deliveries.")
    if train["match_id"].isin(test["match_id"]).any():
        raise ValueError("A match appears in both samples.")
    return train, test


def load_cli_split():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--season", type=int, choices=HOLDOUTS, default=HOLDOUTS[-1],
        help="Test season. Use 2017 to reproduce the original benchmark.",
    )
    return load_split(parser.parse_args().season)


def load_split(season=HOLDOUTS[-1]):
    """Load the bundled records and print the coverage of the chosen split."""
    train, test = split_seasons(load_data(), pd.read_csv(MATCH_PATH), season)
    for name, sample in [(f"Train 2008–{season - 1}", train), (f"Test {season}", test)]:
        print(f"{name}   {sample['match_id'].nunique()} matches   {len(sample):,} deliveries")
    unseen = ~test["batsman"].isin(train["batsman"]) | ~test["bowler"].isin(train["bowler"])
    print(f"Test deliveries with an unseen batter or bowler   {unseen.sum():,}")
    return train, test


def fit_forest(estimator, train, target):
    """Allow only pre-delivery inputs and learn player names from training matches."""
    inputs = ColumnTransformer([
        ("categories", OneHotEncoder(handle_unknown="ignore"), CATEGORIES),
        ("over", "passthrough", ["over"]),
    ])
    forest = estimator(
        n_estimators=100, max_features="sqrt", min_samples_leaf=100,
        max_depth=12, random_state=42,
    )
    return make_pipeline(inputs, forest).fit(train[FEATURES], train[target])
