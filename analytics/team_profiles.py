"""Team and league delivery distributions for the tactics view and simulator."""

from analytics.feature_engineering import classify_phase, regulation_balls
from analytics.preprocessing import with_match_context


PHASES = ("Powerplay", "Middle", "Death")


def _profile(matches, events):
    # Keep runs, legality and wicket together. A wide can also bring a stumping.
    return {
        "matches": matches,
        "balls": sum(legal * n for _, legal, _, n in events),
        "runs": sum(runs * n for runs, _, _, n in events),
        "wickets": sum(wicket * n for _, _, wicket, n in events),
        "dots": sum(n for runs, legal, _, n in events if legal and not runs),
        "events": events,
    }


def _empty_grid():
    return [[_profile(0, []) for _ in PHASES] for _ in (1, 2)]


def _histograms(data, keys):
    """Use the same ordered team outcomes for team and individual simulations."""
    event_fields = ["total_runs", "legal", "team_wicket"]
    counts = data.groupby(keys + event_fields, sort=True).size().reset_index(name="count")
    histogram = counts[event_fields + ["count"]].to_numpy(dtype=int)
    for key, positions in counts.groupby(keys, sort=False).indices.items():
        yield key, histogram[positions].tolist()


def _fill(data, result, team_field=None, role=None):
    keys = ["season", "inning", "phase"]
    if team_field:
        keys.append(team_field)
    matches = data.groupby(keys)["match_id"].nunique()
    for key, events in _histograms(data, keys):
        season, inning, phase, *team = key
        season_data = result[str(season)]
        grid = season_data["teams"][team[0]][role] if team_field else season_data["league"]
        grid[inning - 1][PHASES.index(phase)] = _profile(int(matches[key]), events)


def team_deliveries(deliveries, matches):
    """Apply the same innings, legal-ball and team-wicket rules for every use."""
    data = regulation_balls(with_match_context(deliveries, matches))
    if not data["inning"].isin([1, 2]).all() or not data["over"].between(1, 20).all():
        raise ValueError("Expected regulation innings 1–2 and overs 1–20.")
    data["phase"] = data["over"].map(classify_phase)
    # Include non-striker run-outs and retired out, even without a bowler credit.
    data["team_wicket"] = data["player_dismissed"].notna() & ~data["dismissal_kind"].isin(
        ["retired hurt", "retired not out"]
    )
    return data


def export_profiles(deliveries, matches):
    """Add historical bowling options only to the dashboard's team profiles."""
    data = team_deliveries(deliveries, matches)
    result = profiles_from_rows(data)
    for season in result.values():
        season["fixtures"] = {}
        for team in season["teams"].values():
            team["bowlers"] = [[[] for _ in PHASES] for _ in (1, 2)]
    for game in matches.loc[matches.match_id.isin(data.match_id)].itertuples(index=False):
        fixtures = result[str(game.season)]["fixtures"]
        fixtures[str(game.match_id)] = [game.date, game.team1, game.team2]

    for (season, team, inning, phase), record in bowler_records(data, include_spells=True):
        grid = result[str(season)]["teams"][team]["bowlers"]
        grid[inning - 1][PHASES.index(phase)].append(record)
    return result


def bowler_records(data, *, include_spells=False):
    """Build the same bowling figures and draw counts for any history window."""
    # A bye costs the team a run but the bowler none. It still breaks a dot.
    if data["bowler"].isna().any():
        raise ValueError("Missing bowler on a regulation delivery.")
    data = data.assign(dot=data["legal"] & data["total_runs"].eq(0))
    keys = ["season", "bowling_team", "inning", "phase", "bowler"]
    spells = data.groupby(keys + ["match_id"], as_index=False, sort=True).agg(
        balls=("legal", "sum"), runs=("charged_runs", "sum"),
        wickets=("bowler_wicket", "sum"), dots=("dot", "sum"),
    )
    # Keep the shared match ID so one omission removes every affected spell.
    # Even a spell with no legal balls can contribute charged runs or a wicket.
    fields = ["match_id", "balls", "runs", "wickets"]
    spells["games"] = spells[fields].to_numpy(dtype=int).tolist()
    records = spells.groupby(keys, as_index=False, sort=False).agg(
        matches=("match_id", "size"), balls=("balls", "sum"), runs=("runs", "sum"),
        wickets=("wickets", "sum"), dots=("dots", "sum"), games=("games", list),
    ).sort_values(["balls", "bowler"], ascending=[False, True])
    # Simulating a chase needs the effect on the scoreboard, including byes
    # and run-outs. Keep charged runs and credited wickets for the comparison.
    defending = dict(_histograms(data.loc[data.inning.eq(2)], keys))
    for row in records.itertuples(index=False):
        record = {
            "name": row.bowler, "matches": row.matches, "balls": row.balls,
            "runs": row.runs, "wickets": row.wickets,
        }
        if include_spells:
            record.update(dots=row.dots, games=row.games)
        if row.inning == 2:
            record["events"] = defending[row.season, row.bowling_team, row.inning, row.phase, row.bowler]
        yield (row.season, row.bowling_team, row.inning, row.phase), record


def profiles_from_rows(data):
    """Aggregate prepared rows, which may be restricted to past match dates."""
    result = {}
    for season, rows in data.groupby("season"):
        names = sorted(set(rows["batting_team"]) | set(rows["bowling_team"]))
        result[str(season)] = {
            "league": _empty_grid(),
            "teams": {name: {"bat": _empty_grid(), "bowl": _empty_grid()} for name in names},
        }
    _fill(data, result)
    _fill(data, result, "batting_team", "bat")
    _fill(data, result, "bowling_team", "bowl")
    return result
