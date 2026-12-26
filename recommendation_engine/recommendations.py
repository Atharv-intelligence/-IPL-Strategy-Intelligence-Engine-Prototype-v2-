"""Reusable recommendation filters for matchup analytics."""

from analytics.feature_engineering import classify_phase
from analytics.matchup_analysis import create_matchup_stats
from analytics.matchup_scoring import create_matchup_score


def compare_bowlers(deliveries, batter, phase="All", min_balls=24):
    """Return eligible pairs and the batter's rate across every bowler in this phase."""
    return rank_bowlers(batter_sample(deliveries, batter, phase), min_balls)


def batter_sample(deliveries, batter, phase):
    """Select the regulation deliveries behind the comparison and match log."""
    if phase not in {"All", "Powerplay", "Middle", "Death"}:
        raise ValueError("Unknown innings phase")
    sample = deliveries.loc[deliveries["batsman"].eq(batter) & deliveries["is_super_over"].eq(0)]
    if phase != "All":
        sample = sample.loc[sample["over"].map(classify_phase).eq(phase)]
    return sample


def rank_bowlers(sample, min_balls):
    """Apply the display threshold after calculating the rate for the full sample."""
    if min_balls < 1:
        raise ValueError("min_balls must be positive")
    stats = create_matchup_stats(sample)
    balls = stats["balls_faced"].sum()
    baseline = 100 * stats["runs_scored"].sum() / balls if balls else None
    eligible = stats.loc[stats["balls_faced"].ge(min_balls)]
    ranked = create_matchup_score(eligible).sort_values(
        ["balls_faced", "bowler"], ascending=[False, True], ignore_index=True,
    )
    return ranked, baseline


def bowling_options(pairs, available, minimum):
    """Filter positive-ball records without changing the all-bowler reference.

    An empty selection keeps the explorer's largest-samples-first order.
    Otherwise retain even the names with no record in the exclusion list.
    """
    if minimum < 1:
        raise ValueError("minimum must be positive")
    counts = pairs.set_index("bowler")["balls_faced"].to_dict()
    excluded = {
        name: counts.get(name, 0) for name in available if counts.get(name, 0) < minimum
    }
    options = pairs.loc[pairs["balls_faced"].ge(minimum)].copy()
    if available:
        options = options.loc[options["bowler"].isin(available)].sort_values(
            ["strike_rate", "balls_faced", "bowler"], ascending=[True, False, True]
        )
    options["dismissals_per_100"] = 100 * options["dismissals"] / options["balls_faced"]
    return options, excluded


def comparison_cutoff(records, available, minimum):
    """Highest lower minimum that admits two bowlers under the current filters."""
    if available:
        records = records.loc[records["bowler"].isin(available)]
    if len(records) < 2:
        return None
    cutoff = records["balls_faced"].nlargest(2).iloc[1]
    return int(cutoff) if 0 < cutoff < minimum else None


def scoring_sensitivity(log, first, second):
    """Check the scoring order after removing each shared or separate match once."""
    selected = log.loc[log["bowler"].isin([first, second])]
    games = selected.pivot(
        index="match_id", columns="bowler", values=["runs_scored", "balls_faced"]
    ).fillna(0)
    totals = games.sum()
    remaining = totals - games

    def order(values):
        runs, balls = values["runs_scored"], values["balls_faced"]
        return runs[first] * balls[second] - runs[second] * balls[first]

    if remaining["balls_faced"].eq(0).any().any():
        return "One match supplies all the balls for at least one bowler. The comparison depends on it."
    if not order(totals):
        return None
    differences = order(remaining)
    changed = differences.loc[differences * order(totals) <= 0]
    if changed.empty:
        return f"The scoring order holds when each of the {len(games)} matches is left out in turn."
    verb = "reverses the scoring order" if changed.iloc[0] else "leaves the scoring rates level"
    return (
        f"Leaving out match {changed.index[0]} {verb}. "
        f"The result changes in {len(changed)} of {len(games)} checks."
    )


def get_dangerous_matchups(matchups):
    """Return matchups where the batter has a low strike rate and at least one dismissal."""
    return matchups[
        (matchups["matchup_type"] == "Dangerous")
    ].copy()


def get_favorable_matchups(matchups):
    """Return matchups where the batter has a high strike rate without a dismissal."""
    return matchups[
        (matchups["matchup_type"] == "Favorable")
    ].copy()


def get_top_recommendations(matchups, limit=20):
    """Rank dangerous matchups by dismissals, then by lower strike rate."""
    dangerous = get_dangerous_matchups(matchups)
    return dangerous.sort_values(
        ["dismissals", "strike_rate"],
        ascending=[False, True],
    ).head(limit)
