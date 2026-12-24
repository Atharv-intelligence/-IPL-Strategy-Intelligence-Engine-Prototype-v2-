from analytics.feature_engineering import regulation_balls


def get_top_run_scorers(df):
    return (
        df.loc[df["is_super_over"].eq(0)].groupby("batsman")
        .agg(total_runs=("batsman_runs", "sum"))
        .sort_values("total_runs", ascending=False)
        .reset_index()
    )

def get_top_wicket_takers(df):
    data = regulation_balls(df)
    wickets = data.loc[data["bowler_wicket"]]

    return (
        wickets.groupby("bowler")
        .size()
        .reset_index(name="total_wickets")
        .sort_values("total_wickets", ascending=False)
    )

def get_best_strike_rates(df):
    batting = (
        regulation_balls(df).groupby("batsman")
        .agg(
            runs=("batsman_runs", "sum"),
            balls=("faced", "sum")
        )
        .reset_index()
    )

    batting = batting.loc[batting["balls"].gt(0)].copy()
    batting["strike_rate"] = (
        batting["runs"] / batting["balls"]
    ) * 100

    return batting.sort_values(
        "strike_rate",
        ascending=False
    )

def get_best_economy(df):
    bowling = (
        regulation_balls(df).groupby("bowler")
        .agg(
            runs_conceded=("charged_runs", "sum"),
            balls_bowled=("legal", "sum")
        )
        .reset_index()
    )

    bowling = bowling.loc[bowling["balls_bowled"].gt(0)].copy()
    bowling["economy"] = (
        bowling["runs_conceded"] /
        (bowling["balls_bowled"] / 6)
    )

    return bowling.sort_values(
        "economy"
    )
