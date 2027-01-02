"""Refresh the offline explorer from the same regulation records as Streamlit."""

import json
from base64 import b64encode
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import pandas as pd

from analytics import chase_backtest
from analytics.feature_engineering import create_phase_feature
from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context
from analytics.team_profiles import bowler_records, export_profiles


DOCS = Path(__file__).resolve().parents[1] / "docs"
PAGE = DOCS / "index.html"
ARCHIVE = DOCS / "ipl-matchups.zip"
DATA_TAG = '<script type="application/json" id="records">'
STYLE_TAG = '<link rel="stylesheet" href="matchup.css">'
TEAM_SCRIPTS = ("team-data.js", "simulator.js", "bowling.js", "teams.js")


def export_data(deliveries, matches):
    data = create_phase_feature(with_match_context(deliveries, matches))
    # Use the existing scoring function separately for each phase. A bowler
    # can face the same batter across phases in a single match.
    phases = ["Powerplay", "Middle", "Death"]
    bowlers = sorted(data["bowler"].unique())
    bowler_ids = {name: i for i, name in enumerate(bowlers)}
    batters = {}
    for phase_id, phase in enumerate(phases):
        stats = create_matchup_stats(data.loc[data["phase"].eq(phase)], by_match=True)
        for row in stats.itertuples(index=False):
            batters.setdefault(row.batsman, []).append([
                row.match_id, phase_id, row.inning, bowler_ids[row.bowler],
                row.balls_faced, row.runs_scored, row.dismissals,
            ])
    fixtures = {
        str(m.match_id): [m.date, m.season, m.venue]
        for m in matches.sort_values("match_id").itertuples(index=False)
    }
    return {"phases": phases, "bowlers": bowlers, "matches": fixtures, "batters": batters}


def render(page, data):
    """Replace only the generated data block, keeping markup and logic editable."""
    before, after = page.split(DATA_TAG)
    _, tail = after.split("</script>", 1)
    payload = json.dumps(data, separators=(",", ":"), sort_keys=True).replace("<", "\\u003c")
    return f"{before}{DATA_TAG}\n{payload}\n</script>{tail}"


def chase_checkpoints(chases):
    """Start at over 15 and keep the actual finish, even on a wide in a new over."""
    by_over = chases.groupby(["match_id", "over"])
    totals = by_over.agg(
        runs=("total_runs", "sum"), wickets=("team_wicket", "sum"), balls=("legal", "sum"),
    ).groupby(level="match_id").cumsum()
    totals["bowlers"] = by_over.bowler.unique().map(list)
    scores = {}
    for match_id, group in totals.groupby(level="match_id"):
        last = group.droplevel("match_id").loc[15:]
        if (len(last) < 2 or last.index.tolist() != list(range(15, 15 + len(last)))
                or last.balls.iloc[:-1].tolist() != [6 * over for over in last.index[:-1]]
                or last.balls.iloc[-1] > 6 * last.index[-1]):
            raise ValueError(f"Invalid chase checkpoints in match {match_id}.")
        scores[match_id] = last.to_dict("records")
    return scores


def replay_records(rows, days, observed, results):
    """Pair over-end scores with the same earlier-date inputs used by the backtest."""
    expected = observed.assign(date=observed.date.dt.strftime("%Y-%m-%d"), trials=chase_backtest.TRIALS)
    if (not results.reindex(columns=expected.columns).equals(expected)
            or not {"team_wins", "league_wins"}.issubset(results.columns)):
        raise ValueError("Stale chase-replay.csv. Run python -m analytics.chase_backtest --export.")
    chases = rows.loc[rows.inning.eq(2) & rows.match_id.isin(observed.index)]
    checkpoints = chase_checkpoints(chases)
    # Keep both names when a replacement bowler finishes an over. Over 15
    # already lives in the first checkpoint, so avoid counting it twice.
    opening = chases.loc[chases.over.lt(15)].groupby(["match_id", "over"]).bowler.unique()
    # At 90 legal balls only death-over events can be drawn. Preserve their
    # original order so seed 2025 reproduces the same trials in the browser.
    history = {}
    for day in days:
        season = day["season"]
        for game in day["games"]:
            history[game["id"]] = {
                "bat": season["teams"][game["second"]]["bat"][1][2]["events"],
                "bowl": season["teams"][game["first"]]["bowl"][1][2]["events"],
                "league": season["league"][1][2]["events"],
            }
    records = results.reset_index().to_dict("records")
    # Include warm-up games outside the replay list. The model may use only
    # standard chases on earlier dates, including on doubleheader days.
    death = rows.loc[rows.inning.eq(2) & rows.phase.eq("Death")]
    for record in records:
        match_id = record["match_id"]
        spells = opening.loc[match_id]
        if spells.index.tolist() != list(range(1, 15)):
            raise ValueError(f"Incomplete opening overs in match {match_id}.")
        record["openingBowlers"] = spells.map(list).tolist()
        record["overs"] = checkpoints[match_id]
        record["history"] = history[match_id]
        prior = death.loc[death.date.lt(record["date"]) & death.bowling_team.eq(record["first"])]
        record["priorBowlers"] = [player for _, player in bowler_records(prior)]
    return records


def team_data(deliveries, matches):
    profiles = export_profiles(deliveries, matches)
    rows, games = chase_backtest.standard_games(deliveries, matches, pd.read_csv(chase_backtest.TARGETS))
    days, observed = chase_backtest.prepare(rows, games)
    results = pd.read_csv(chase_backtest.EXPORT, index_col="match_id")
    replays = replay_records(rows, days, observed, results)
    profiles["2025"]["chaseReplay"] = replays
    final = next((r for r in replays if r["match_id"] == 1473511), None)
    if not final or final["end_balls"] != 120:
        raise ValueError("Incomplete last five overs in the 2025 final.")
    profiles["2025"]["finalChase"] = {
        "matchId": final["match_id"], "first": final["first"], "second": final["second"],
        "target": final["target"],
        "overs": [{k: point[k] for k in ("runs", "wickets", "balls")} for point in final["overs"]],
    }
    payload = json.dumps(profiles, separators=(",", ":"), sort_keys=True)
    return "const teamSeasons = " + payload.replace("<", "\\u003c") + ";\n"


def standalone(page):
    """Inline scripts, stylesheet, artwork and licensed fonts for offline use."""
    for name in TEAM_SCRIPTS:
        script = (DOCS / name).read_text(encoding="utf-8")
        page = page.replace(f'<script src="{name}"></script>', f"<script>\n{script}</script>")
    before, after = page.split(STYLE_TAG)
    css = (DOCS / "matchup.css").read_text(encoding="utf-8")
    assets = DOCS / "assets"
    for name, mime in [
        ("stadium.jpg", "image/jpeg"),
        ("inter.woff2", "font/woff2"),
        ("barlow.woff2", "font/woff2"),
    ]:
        url = f'url("assets/{name}")'
        if url not in css:
            raise ValueError(f"Missing asset reference in matchup.css: {url}")
        encoded = b64encode((assets / name).read_bytes()).decode("ascii")
        css = css.replace(url, f'url("data:{mime};base64,{encoded}")')
    licenses = "\n".join(
        (assets / f"{font}-LICENSE.txt").read_text(encoding="utf-8")
        for font in ("inter", "barlow")
    )
    return f"{before}<style>\n/*\n{licenses}\n*/\n{css}\n</style>{after}"


def team_component():
    """Share the dashboard, simulation engine and bundled data with Streamlit."""
    page = PAGE.read_text(encoding="utf-8")
    panel = page.split("<!-- Team dashboard -->")[1].split("<!-- End team dashboard -->")[0]
    scripts = "".join(f'<script src="{name}"></script>' for name in TEAM_SCRIPTS)
    return standalone(
        f'<!doctype html><html lang="en"><head><meta charset="utf-8">{STYLE_TAG}</head>'
        f'<body><main>{panel}</main>{scripts}</body></html>'
    )


def main():
    deliveries, matches = load_data(), pd.read_csv(MATCH_PATH)
    data = export_data(deliveries, matches)
    (DOCS / "team-data.js").write_bytes(team_data(deliveries, matches).encode("utf-8"))
    page = render(PAGE.read_text(encoding="utf-8"), data)
    offline = standalone(page)
    PAGE.write_bytes(page.encode("utf-8"))
    # A fixed member timestamp keeps rebuilds independent of the system clock.
    with ZipFile(ARCHIVE, "w") as archive:
        archive.writestr(ZipInfo("ipl-matchups.html"), offline.encode("utf-8"), compress_type=ZIP_DEFLATED)
    print(f"Built {PAGE.name} and {ARCHIVE.name} for {len(data['batters'])} batters.")


if __name__ == "__main__":
    main()
