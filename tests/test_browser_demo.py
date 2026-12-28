import json
import re
from collections import defaultdict
from unittest import TestCase
from zipfile import ZipFile

import pandas as pd

from analytics.build_demo import (
    ARCHIVE, DATA_TAG, PAGE, export_data, render, standalone, team_component, team_data,
)
from analytics.preprocessing import MATCH_PATH, load_data
from recommendation_engine.recommendations import compare_bowlers


class TestBrowserDemo(TestCase):
    @classmethod
    def setUpClass(cls):
        cls.deliveries = load_data()
        cls.page = PAGE.read_text(encoding="utf-8")
        cls.data = json.loads(cls.page.split(DATA_TAG)[1].split("</script>", 1)[0])

    def test_download_is_current_and_self_contained(self):
        rebuilt = render(self.page, export_data(self.deliveries, pd.read_csv(MATCH_PATH)))
        self.assertEqual(rebuilt, self.page, "Refresh the demo with python -m analytics.build_demo")
        with ZipFile(ARCHIVE) as archive:
            self.assertEqual(archive.namelist(), ["ipl-matchups.html"])
            offline = archive.read("ipl-matchups.html").decode("utf-8")
        self.assertTrue(offline == standalone(self.page), "Rebuild the offline ZIP")
        resources = re.findall(r"<(?:script|img|link)\b[^>]*\s(?:src|href)=(\S+)", offline, re.I)
        for url in resources:
            self.assertTrue(url.lstrip("\"'").startswith("data:"), url[:60])
        css = offline.split("<style>", 1)[1].split("</style>", 1)[0]
        self.assertNotIn("@import", css)
        for url in re.findall(r"url\(([^)]+)\)", css):
            self.assertTrue(url.strip(" \"'").startswith(("data:", "#")), url[:60])
        self.assertIn("data:image/jpeg;base64,", css)
        self.assertEqual(css.count("data:font/woff2;base64,"), 2)
        for font in ("inter", "barlow"):
            license_path = PAGE.parent / "assets" / f"{font}-LICENSE.txt"
            self.assertIn(license_path.read_text(encoding="utf-8"), css)

    def test_team_dashboard_shares_the_rebuilt_profiles_and_engine(self):
        expected = team_data(self.deliveries, pd.read_csv(MATCH_PATH))
        self.assertTrue(expected == (PAGE.parent / "team-data.js").read_text(encoding="utf-8"))
        component = team_component()
        self.assertIn('id="teamLab"', component)
        self.assertNotIn('id="playerLab"', component)
        self.assertNotIn('<script src=', component)
        self.assertTrue(expected in component)
        self.assertTrue((PAGE.parent / "simulator.js").read_text(encoding="utf-8") in component)

    def test_exported_records_reconcile_to_the_explorer(self):
        for batter, phase, innings in [
            ("V Kohli", "Middle", None), ("SR Watson", "Middle", None),
            ("V Kohli", "All", None), ("V Kohli", "Death", 2),
            ("V Kohli", "Middle", 2), ("V Kohli", "Powerplay", 1),
        ]:
            with self.subTest(batter=batter, phase=phase, innings=innings):
                deliveries = self.deliveries
                if innings:
                    deliveries = deliveries.loc[deliveries.inning.eq(innings)]
                pairs, baseline = compare_bowlers(deliveries, batter, phase, min_balls=1)
                counts = defaultdict(lambda: [0, 0, 0, set()])
                for match, part, inning, bowler, balls, runs, outs in self.data["batters"][batter]:
                    if phase != "All" and self.data["phases"][part] != phase:
                        continue
                    if innings and innings != inning:
                        continue
                    self.assertIn(str(match), self.data["matches"])
                    record = counts[self.data["bowlers"][bowler]]
                    record[0] += balls
                    record[1] += runs
                    record[2] += outs
                    record[3].add(match)

                expected = {
                    row.bowler: (row.balls_faced, row.runs_scored, row.dismissals, row.matches)
                    for row in pairs.itertuples()
                }
                actual = {
                    name: (balls, runs, outs, len(matches))
                    for name, (balls, runs, outs, matches) in counts.items() if balls
                }
                self.assertEqual(expected, actual)
                total_balls = sum(row[0] for row in counts.values())
                total_runs = sum(row[1] for row in counts.values())
                self.assertAlmostEqual(100 * total_runs / total_balls, baseline)
