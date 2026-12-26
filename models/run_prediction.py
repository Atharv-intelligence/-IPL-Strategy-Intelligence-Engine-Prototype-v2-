"""Compare run estimates against the training median on a held-out season."""

import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error

from models.evaluation import FEATURES, fit_forest, load_cli_split


def evaluate(train, test):
    model = fit_forest(RandomForestRegressor, train, "batsman_runs")
    median = train["batsman_runs"].median()
    phase_medians = train.groupby("phase")["batsman_runs"].median()
    actual = test["batsman_runs"]
    estimates = {
        "Training median": np.full(len(test), median),
        "Training phase median": test["phase"].map(phase_medians).fillna(median),
        "Random forest": model.predict(test[FEATURES]),
    }
    return {name: mean_absolute_error(actual, values) for name, values in estimates.items()}


if __name__ == "__main__":
    samples = load_cli_split()
    print("Runs off the bat   MAE (lower is better)")
    for name, error in evaluate(*samples).items():
        print(f"{name:<22} {error:.6f}")
