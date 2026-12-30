"""Refresh the offline explorer from the same regulation records as Streamlit."""

import json
from base64 import b64encode
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import pandas as pd

from analytics.feature_engineering import create_phase_feature
from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context
from analytics.team_profiles import export_profiles, team_deliveries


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


def final_chase(deliveries, matches):
    """Keep the actual 2025 final scorecard separate from simulated deliveries."""
    match_id = 1473511
    rows = team_deliveries(deliveries.loc[deliveries.match_id.eq(match_id)], matches)
    first, second = (rows.loc[rows.inning.eq(i)] for i in (1, 2))
    if first.empty or second.empty or not rows.season.eq(2025).all():
        raise ValueError("Missing 2025 final innings for the chase example.")
    by_over = second.groupby("over").agg(
        runs=("total_runs", "sum"), wickets=("team_wicket", "sum"), balls=("legal", "sum"),
    ).cumsum().loc[15:20]
    if by_over.balls.tolist() != list(range(90, 121, 6)):
        raise ValueError("Incomplete last five overs in the 2025 final.")
    return {
        "matchId": match_id, "first": first.batting_team.iloc[0], "second": second.batting_team.iloc[0],
        "target": int(first.total_runs.sum()) + 1, "overs": by_over.to_dict("records"),
    }


def team_data(deliveries, matches):
    profiles = export_profiles(deliveries, matches)
    profiles["2025"]["finalChase"] = final_chase(deliveries, matches)
    # The offline app reads the same held-out results as the public CSV.
    # Updating the simulations is a separate Node-assisted step.
    profiles["2025"]["chaseReplay"] = pd.read_csv(DOCS / "chase-replay.csv").to_dict("records")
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
