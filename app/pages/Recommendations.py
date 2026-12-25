import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import DATA_PATH, MATCH_PATH, load_data, with_match_context
from recommendation_engine.recommendations import batter_sample, rank_bowlers


@st.cache_data(show_spinner=False)
def read_deliveries(modified_ns, match_modified_ns):
    return with_match_context(load_data(), pd.read_csv(MATCH_PATH))


def filter_matches(data, sample):
    columns = st.columns([2, 3, 3])
    seasons = columns[0].multiselect(
        "Seasons", sorted(data["season"].unique().tolist()), placeholder="All seasons"
    )
    venues = columns[1].multiselect(
        "Venues", sorted(data["venue"].unique()), placeholder="All venues"
    )
    innings = columns[2].radio("Batting situation", ["Both", "Batting first", "Chasing"], horizontal=True)
    if seasons:
        sample = sample.loc[sample["season"].isin(seasons)]
    if venues:
        sample = sample.loc[sample["venue"].isin(venues)]
    if innings != "Both":
        sample = sample.loc[sample["inning"].eq(1 if innings == "Batting first" else 2)]
    return sample


def show_match_log(sample, bowlers):
    selected = sample.loc[sample["bowler"].isin(bowlers)]
    log = create_matchup_stats(selected, by_match=True).sort_values(
        ["date", "match_id", "bowler"], ascending=[False, True, True]
    )
    log["inning"] = log["inning"].map({1: "Batting first", 2: "Chasing"})
    columns = {
        "date": "Date", "bowler": "Bowler", "runs_scored": "Runs",
        "balls_faced": "Balls", "dismissals": "Dismissals", "strike_rate": "Strike rate",
        "inning": "Situation", "bowling_team": "Opponent", "venue": "Venue", "match_id": "Match ID",
    }
    with st.expander(f"Match log for {' and '.join(bowlers)}"):
        st.caption("One row per bowler per match, using the same phase and filters as the comparison.")
        st.dataframe(log[list(columns)].rename(columns=columns).round(2), hide_index=True)


def show_record(row):
    st.metric("Batting strike rate", f"{row.strike_rate:.2f}")
    st.write(f"**{row.runs_scored} runs** off **{row.balls_faced} balls**")
    st.caption(f"Dismissals: {row.dismissals} · Matches: {row.matches}")


def render():
    st.caption("IPL STRATEGY   /   HISTORICAL MATCHUPS")
    st.title("Who kept the batter quiet?")
    st.write("Compare two bowlers in the same phase. Lower strike rates mean slower scoring.")
    try:
        data = read_deliveries(DATA_PATH.stat().st_mtime_ns, MATCH_PATH.stat().st_mtime_ns)
    except (OSError, ValueError) as error:
        st.error(f"Could not load match records. {error}")
        return

    batters = sorted(data.loc[data["is_super_over"].eq(0), "batsman"].dropna().unique())
    if not batters:
        st.info("No regulation innings found in the data.")
        return
    controls = st.columns([2, 2, 2])
    batter = controls[0].selectbox(
        "Batter", batters, index=batters.index("V Kohli") if "V Kohli" in batters else 0
    )
    phase = controls[1].selectbox("Innings phase", ["All", "Powerplay", "Middle", "Death"], index=2)
    minimum = controls[2].slider("Minimum balls per bowler", 1, 100, 24)
    sample = filter_matches(data, batter_sample(data, batter, phase))
    if sample.empty:
        st.info("No deliveries match this selection. Clear a filter or change the phase.")
        return
    pairs, baseline = rank_bowlers(sample, minimum)
    if pairs.empty:
        most = sample["wide_runs"].eq(0).groupby(sample["bowler"]).sum().max()
        if most == 0:
            st.info("Only wides match this selection. Broaden the filters to see batting rates.")
        else:
            st.info(f"No bowler clears this cutoff. Set the minimum to {most} or lower to see results.")
        return

    st.divider()
    description = {"All": "All overs", "Powerplay": "Powerplay", "Middle": "Middle overs", "Death": "Death overs"}
    st.subheader(f"{batter} · {description[phase]}")
    st.caption(
        f"Matches: {sample['match_id'].nunique()} · "
        f"Strike rate against all bowlers in this selection: {baseline:.2f}. "
        "Bowlers are listed by balls faced."
    )
    bowlers = pairs["bowler"].tolist()
    columns = st.columns(2)
    with columns[0]:
        first = st.selectbox("Bowler A", bowlers)
        selected = [first]
        a = pairs.loc[pairs["bowler"].eq(first)].iloc[0]
        show_record(a)
    with columns[1]:
        if len(bowlers) > 1:
            second = st.selectbox("Bowler B", [name for name in bowlers if name != first])
            selected.append(second)
            b = pairs.loc[pairs["bowler"].eq(second)].iloc[0]
            show_record(b)
        else:
            st.info("Only one bowler qualifies. Lower the cutoff to compare two.")

    if len(bowlers) > 1:
        slower, faster = sorted([a, b], key=lambda row: row.strike_rate)
        gap = faster.strike_rate - slower.strike_rate
        if gap < 0.005:
            st.info("The two batting strike rates are level to two decimal places.")
        else:
            st.info(
                f"{batter} scored {gap:.2f} fewer runs per 100 balls against "
                f"{slower.bowler} than against {faster.bowler} in this sample."
            )

        fig = go.Figure(go.Bar(
            x=[a.strike_rate, b.strike_rate], y=[first, second], orientation="h",
            marker_color=["#337BC1", "#148477"], text=[f"{x.strike_rate:.2f}" for x in (a, b)],
            textposition="outside", cliponaxis=False,
            hovertemplate="%{y} · %{x:.2f} runs per 100 balls<extra></extra>",
        ))
        fig.add_vline(x=baseline, line_dash="dot", line_color="#8795A5")
        fig.update_layout(
            height=215, margin=dict(l=5, r=30, t=8, b=5),
            xaxis=dict(title="Runs per 100 balls", range=[0, 1.22 * max(1, baseline, a.strike_rate, b.strike_rate)]),
            yaxis=dict(autorange="reversed", type="category"),
        )
        st.plotly_chart(fig)
        st.caption("The dotted line shows the batter’s rate against all bowlers under these filters.")

    show_match_log(sample, selected)
    st.subheader("All qualifying bowlers")
    table = pairs.drop(columns="batsman").rename(columns={
        "bowler": "Bowler", "matches": "Matches", "runs_scored": "Runs",
        "balls_faced": "Balls", "dismissals": "Dismissals",
        "strike_rate": "Strike rate", "matchup_type": "Batter signal",
    })
    st.dataframe(table.round(2), hide_index=True)
    st.caption(
        "Signals use fixed rules described in Methodology. Small samples can be misleading. "
        "These records do not predict the next over."
    )


render()
