"""Evaluate bowler-credited striker dismissals on a held-out season."""

import numpy as np
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import average_precision_score, brier_score_loss

from models.evaluation import FEATURES, fit_forest, load_cli_split


def evaluate(train, test):
    if train["bowler_wicket"].nunique() != 2:
        raise ValueError("Training requires both wicket and non-wicket deliveries.")
    model = fit_forest(RandomForestClassifier, train, "bowler_wicket")
    actual = test["bowler_wicket"]
    prevalence = train["bowler_wicket"].mean()
    phase_rates = train.groupby("phase")["bowler_wicket"].mean()
    estimates = {
        "Training prevalence": np.full(len(test), prevalence),
        "Training phase rate": test["phase"].map(phase_rates).fillna(prevalence),
        "Random forest": model.predict_proba(test[FEATURES])[:, 1],
    }
    return {
        name: (brier_score_loss(actual, scores), average_precision_score(actual, scores))
        for name, scores in estimates.items()
    }


if __name__ == "__main__":
    train, test = load_cli_split()
    print(f"Test striker dismissals credited to the bowler   {test['bowler_wicket'].sum()}")
    print("Method                Brier ↓    Average precision ↑")
    for name, (brier, ap) in evaluate(train, test).items():
        print(f"{name:<20} {brier:.6f}   {ap:.6f}")
