"""Shared out-of-season evaluation for the two delivery experiments."""

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder

from analytics.feature_engineering import create_phase_feature, regulation_balls
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context


CATEGORIES = ["phase", "batsman", "bowler"]
FEATURES = ["over", *CATEGORIES]


def split_seasons(deliveries, matches):
    """Reproduce the original 2017 holdout independently of later IPL seasons."""
    data = with_match_context(deliveries, matches)
    if not pd.to_datetime(data["date"]).dt.year.eq(data["season"]).all():
        raise ValueError("Match date and season disagree.")
    # Keep 2018 onward out of the published experiment, including feature fitting.
    data = create_phase_feature(regulation_balls(data.loc[data["season"].le(2017)]))
    train = data.loc[data["season"].between(2008, 2016)]
    test = data.loc[data["season"].eq(2017)]
    if train.empty or test.empty or len(train) + len(test) != len(data):
        raise ValueError("Expected 2008–2016 training data and a 2017 test season.")
    if train["match_id"].isin(test["match_id"]).any():
        raise ValueError("A match appears in both samples.")
    return train, test


def load_split():
    train, test = split_seasons(load_data(), pd.read_csv(MATCH_PATH))
    for name, sample in [("Train 2008–2016", train), ("Test 2017", test)]:
        print(f"{name}   {sample['match_id'].nunique()} matches   {len(sample):,} deliveries")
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
