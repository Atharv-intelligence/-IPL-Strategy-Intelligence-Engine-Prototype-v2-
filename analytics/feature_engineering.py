from analytics.preprocessing import load_data


BOWLER_DISMISSALS = {
    "bowled", "caught", "caught and bowled", "lbw", "stumped", "hit wicket",
}


def regulation_balls(df):
    """Separate deliveries faced, legal balls bowled and wickets credited."""
    data = df.loc[df["is_super_over"].eq(0)]
    faced = data["wide_runs"].eq(0)
    bowler_wicket = (
        data["player_dismissed"].eq(data["batsman"])
        & data["dismissal_kind"].isin(BOWLER_DISMISSALS)
    )
    return data.assign(
        faced=faced,
        legal=faced & data["noball_runs"].eq(0),
        bowler_wicket=bowler_wicket,
        charged_runs=data["batsman_runs"] + data["wide_runs"] + data["noball_runs"],
    )


def classify_phase(over):

    if over <= 6:
        return "Powerplay"

    elif over <= 15:
        return "Middle"

    else:
        return "Death"


def create_phase_feature(df):

    df["phase"] = df["over"].apply(classify_phase)

    return df


def create_wicket_feature(df):

    df["is_wicket"] = df["player_dismissed"].notna().astype(int)

    return df


if __name__ == "__main__":

    file_path = "data/raw/deliveries (2).csv"

    data = load_data(file_path)

    data = create_phase_feature(data)

    data = create_wicket_feature(data)

    print(
        data[
            [
                "over",
                "phase",
                "player_dismissed",
                "is_wicket"
            ]
        ].head(20)
    )
