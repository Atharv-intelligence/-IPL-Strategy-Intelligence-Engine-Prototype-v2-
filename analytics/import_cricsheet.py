"""Extend the original IPL data with 2018–25 from Cricsheet's IPL JSON ZIP."""

import argparse
import csv
import gzip
import io
import json
from collections import Counter
from datetime import date
from pathlib import Path
from zipfile import ZipFile


RAW = Path(__file__).resolve().parents[1] / "data" / "raw"
EXPECTED = {2018: 60, 2019: 60, 2020: 60, 2021: 60, 2022: 74, 2023: 74, 2024: 71, 2025: 74}
# These players appear with two different scorecard names in this period.
DISPLAY_NAMES = {"21d4e29b": "Navdeep Saini", "12314277": "Arshad Khan"}


def delivery_rows(match_id, match):
    """Map Cricsheet's delivery order to the original one-based CSV schema."""
    info = match["info"]
    people = info["registry"]["people"]

    def player(name):
        return DISPLAY_NAMES.get(people[name], name)

    for number, innings in enumerate(match["innings"], 1):
        batting = innings["team"]
        bowling, = [team for team in info["teams"] if team != batting]
        super_over = innings.get("super_over", False)
        if super_over != (number > 2) or innings.get("penalty_runs"):
            raise ValueError(f"Unexpected innings in {match_id}")
        for over in innings["overs"]:
            for ball, event in enumerate(over["deliveries"], 1):
                extras = event.get("extras", {})
                runs = event["runs"]
                fields = [extras.get(k, 0) for k in ("wides", "byes", "legbyes", "noballs", "penalty")]
                if sum(fields) != runs["extras"] or runs["batter"] + runs["extras"] != runs["total"]:
                    raise ValueError(f"Runs do not reconcile for {match_id}")
                wickets = event.get("wickets", [])
                if len(wickets) > 1:
                    raise ValueError(f"Multiple dismissals on one delivery in {match_id}")
                wicket = wickets[0] if wickets else {}
                fielders = " / ".join(
                    player(f["name"]) for f in wicket.get("fielders", []) if "name" in f
                )
                yield [
                    match_id, number, batting, bowling, over["over"] + 1, ball,
                    player(event["batter"]), player(event["non_striker"]), player(event["bowler"]),
                    int(super_over), *fields, runs["batter"], runs["extras"], runs["total"],
                    player(wicket["player_out"]) if wicket else "", wicket.get("kind", ""), fielders,
                ]


def build(archive, raw=RAW):
    index = raw / "match_index.csv"
    with index.open(encoding="utf-8", newline="") as stream:
        reader = csv.reader(stream)
        header = next(reader)
        original = [row for row in reader if int(row[1]) < 2018]
    ids = {int(row[0]) for row in original}
    if len(original) != 636 or len(ids) != 636:
        raise ValueError("Expected the original 636 fixtures")

    output = io.StringIO(newline="")
    writer = csv.writer(output, lineterminator="\n")
    with (raw / "deliveries (2).csv").open(encoding="utf-8") as stream:
        writer.writerow(next(csv.reader(stream)))
    fixtures = []
    with ZipFile(archive) as source:
        for filename in sorted(source.namelist()):
            if not filename.endswith(".json"):
                continue
            match = json.loads(source.read(filename))
            info = match["info"]
            # Some seasons use split labels such as "2020/21".
            day = date.fromisoformat(info["dates"][0])
            if day.year not in EXPECTED:
                continue
            match_id = int(Path(filename).stem)
            if info["event"]["name"] != "Indian Premier League" or match_id in ids:
                raise ValueError(f"Unexpected or repeated fixture {filename}")
            deliveries = list(delivery_rows(match_id, match))
            if not deliveries:
                raise ValueError(f"No deliveries in {filename}")
            ids.add(match_id)
            writer.writerows(deliveries)
            fixtures.append([match_id, day.year, day.isoformat(), *info["teams"], info["venue"]])
    totals = Counter(row[1] for row in fixtures)
    if totals != EXPECTED:
        raise ValueError(f"Review IPL season coverage before updating files: {totals}")

    # Rebuild the extension only after checking coverage. Never rewrite the legacy balls.
    with gzip.GzipFile(raw / "deliveries_2018_2025.csv.gz", mode="wb", mtime=0) as target:
        target.write(output.getvalue().encode("utf-8"))
    with index.open("w", encoding="utf-8", newline="") as stream:
        writer = csv.writer(stream, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(original)
        writer.writerows(sorted(fixtures, key=lambda row: (row[2], row[0])))
    print(f"Added {len(fixtures)} IPL fixtures, {len(ids)} total.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path, help="Local path to ipl_json.zip from cricsheet.org")
    build(parser.parse_args().archive)
