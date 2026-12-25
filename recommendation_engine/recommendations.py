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
