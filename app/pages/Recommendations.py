from urllib.parse import urlencode

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import DATA_PATH, MATCH_PATH, RECENT_PATH, load_data, with_match_context
from recommendation_engine.recommendations import (
    batter_sample, bowling_options, comparison_cutoff, rank_bowlers, scoring_sensitivity,
)


@st.cache_data(show_spinner=False)
def read_deliveries(modified_ns):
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
    return sample, seasons, venues, innings


def show_public_link(filters, selected=()):
    """Only offer a public view when it can reproduce every match filter."""
    if len(filters["season"]) > 1 or len(filters["venue"]) > 1:
        st.caption("To share this view, choose at most one season and one venue. Leave either filter blank for all.")
        return
    # Keep the displayed pair in order, separately from the complete shortlist.
    pair = dict(zip(("a", "b"), selected))
    query = urlencode({**filters, **pair}, doseq=True)
    demo = "https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/"
    st.link_button("Open this matchup in the public demo", f"{demo}?{query}#players")


def show_match_log(sample, bowlers):
    selected = sample.loc[sample["bowler"].isin(bowlers)]
    log = create_matchup_stats(selected, by_match=True).sort_values(
        ["date", "match_id", "bowler"], ascending=[False, True, True]
    )
    if len(bowlers) == 2:
        result = scoring_sensitivity(log, *bowlers)
        if result:
            st.caption(result)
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
    st.caption(f"Dismissals: {row.dismissals} · Per 100 balls: {row.dismissals_per_100:.2f} · Matches: {row.matches}")


def small_sample(row):
    return row.balls_faced < 24 or row.matches < 5


def set_minimum(value):
    st.session_state["minimum_balls"] = value


def offer_comparison(records, available, minimum, message):
    cutoff = comparison_cutoff(records, available, minimum)
    if cutoff is None:
        action = "Add another bowler or widen the match filters." if available else "Widen the match filters."
        st.info(f"{message} {action}")
        return
    preview, _ = bowling_options(records, available, cutoff)
    balls = "1 ball" if cutoff == 1 else f"{cutoff} balls"
    st.info(f"{message} A minimum of {balls} would include {len(preview)} bowlers.")
    if any(small_sample(row) for row in preview.itertuples()):
        st.caption("Small sample. At least one bowler has fewer than 24 balls or five matches.")
    st.button(f"Compare at {balls}", on_click=set_minimum, args=(cutoff,))


def show_leaders(pairs, label, field, rate):
    st.write(f"**{label}**")
    for row in pairs.loc[pairs[field].eq(rate)].itertuples():
        warning = " · **Small sample**" if small_sample(row) else ""
        st.write(
            f"{row.bowler} ({rate:.2f}) · Runs {row.runs_scored} · Balls {row.balls_faced} "
            f"· Matches {row.matches} · Dismissals {row.dismissals}{warning}"
        )


def show_shortlist(pairs):
    slowest = pairs["strike_rate"].min()
    highest = pairs["dismissals_per_100"].max()
    show_leaders(pairs, "Fewest runs per 100 balls", "strike_rate", slowest)
    if highest:
        show_leaders(pairs, "Most dismissals per 100 balls", "dismissals_per_100", highest)
    else:
        st.write("None of these bowlers dismissed the batter in this sample.")
    st.caption("Small sample means fewer than 24 balls or five matches. One wicket can change the rate sharply.")


def render():
    st.caption("IPL STRATEGY   /   2008–2025   ·   2018–25 data from [Cricsheet](https://cricsheet.org/) ([ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/))")
    st.title("Who kept the batter quiet?")
    st.write("Compare two bowlers in the same phase. Lower strike rates mean slower scoring.")
    try:
        data = read_deliveries(tuple(path.stat().st_mtime_ns for path in (DATA_PATH, RECENT_PATH, MATCH_PATH)))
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
    minimum = controls[2].slider("Minimum balls per bowler", 1, 200, 24, key="minimum_balls")
    sample, seasons, venues, innings = filter_matches(data, batter_sample(data, batter, phase))
    available = st.multiselect(
        "Available bowlers", sorted(data["bowler"].dropna().unique()),
        placeholder="All bowlers · choose names to build a shortlist",
        help="You supply the options. The records cannot tell us who is available today.",
    )
    filters = {
        "batter": batter, "phase": phase,
        "innings": {"Both": "both", "Batting first": "1", "Chasing": "2"}[innings],
        "minimum": minimum, "season": seasons, "venue": venues, "available": available,
    }
    if sample.empty:
        st.info("No deliveries match this selection. Clear a filter or change the phase.")
        show_public_link(filters)
        return
    records, baseline = rank_bowlers(sample, 1)
    pairs, excluded = bowling_options(records, available, minimum)
    if excluded:
        details = ", ".join(f"{name} ({balls})" for name, balls in excluded.items())
        st.caption(f"Below the {minimum}-ball minimum · balls faced · {details}")
    if pairs.empty:
        if records.empty:
            st.info("Only wides match this selection. Broaden the filters to see batting rates.")
        else:
            message = "No selected bowler qualifies." if available else "No bowler clears this cutoff."
            offer_comparison(records, available, minimum, message)
        show_public_link(filters)
        return

    st.divider()
    description = {"All": "All overs", "Powerplay": "Powerplay", "Middle": "Middle overs", "Death": "Death overs"}
    st.subheader(f"{batter} · {description[phase]}")
    st.caption(
        f"Matches: {sample['match_id'].nunique()} · "
        f"Strike rate against all bowlers in this selection: {baseline:.2f}. "
        + ("Shortlist sorted by lowest strike rate." if available else "Bowlers are listed by balls faced.")
    )
    if available and len(pairs) > 1:
        show_shortlist(pairs)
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
            offer_comparison(records, available, minimum, "Only one bowler qualifies.")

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

    if any(small_sample(row) for row in pairs.itertuples() if row.bowler in selected):
        st.warning("Small sample. At least one record covers fewer than 24 balls or five matches.")
    show_match_log(sample, selected)
    show_public_link(filters, selected)
    st.subheader("Your qualifying bowlers" if available else "All qualifying bowlers")
    table = pairs.drop(columns="batsman").rename(columns={
        "bowler": "Bowler", "matches": "Matches", "runs_scored": "Runs",
        "balls_faced": "Balls", "dismissals": "Dismissals",
        "strike_rate": "Strike rate", "dismissals_per_100": "Dismissals / 100", "matchup_type": "Batter signal",
    })
    st.dataframe(table.round(2), hide_index=True)
    st.caption(
        "Signals use fixed rules described in Methodology. Small samples can be misleading. "
        "These records do not predict the next over."
    )


render()
