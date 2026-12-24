from analytics.preprocessing import load_data
from analytics.feature_engineering import regulation_balls


def create_matchup_stats(df):
    matchup_stats = (
        regulation_balls(df).groupby(["batsman", "bowler"])
        .agg(
            matches=("match_id", "nunique"),
            runs_scored=("batsman_runs", "sum"),
            balls_faced=("faced", "sum"),
            dismissals=("bowler_wicket", "sum"),
        )
        .reset_index()
    )

    # A wide can produce a stumping, but a wide-only pair has no batting rate.
    balls = matchup_stats["balls_faced"]
    matchup_stats["strike_rate"] = matchup_stats["runs_scored"].mul(100).div(
        balls.where(balls.gt(0))
    )

    return matchup_stats


if __name__ == "__main__":
    print(create_matchup_stats(load_data()).head(20))
