"""Refresh the offline explorer from the same regulation records as Streamlit."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

import pandas as pd

from analytics.feature_engineering import create_phase_feature
from analytics.matchup_analysis import create_matchup_stats
from analytics.preprocessing import MATCH_PATH, load_data, with_match_context


DOCS = Path(__file__).resolve().parents[1] / "docs"
PAGE = DOCS / "index.html"
ARCHIVE = DOCS / "ipl-matchups.zip"
DATA_TAG = '<script type="application/json" id="records">'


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


def main():
    data = export_data(load_data(), pd.read_csv(MATCH_PATH))
    page = render(PAGE.read_text(encoding="utf-8"), data)
    PAGE.write_bytes(page.encode("utf-8"))
    # A fixed member timestamp keeps rebuilds independent of the system clock.
    with ZipFile(ARCHIVE, "w") as archive:
        archive.writestr(ZipInfo("ipl-matchups.html"), page.encode("utf-8"), compress_type=ZIP_DEFLATED)
    print(f"Built {PAGE.name} and {ARCHIVE.name} for {len(data['batters'])} batters.")


if __name__ == "__main__":
    main()
