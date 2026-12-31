"""Reopen Streamlit player selections in the public matchup explorer."""

from pathlib import Path
from unittest import TestCase
from urllib.parse import parse_qs, urlsplit

from streamlit.testing.v1 import AppTest


class TestMatchupLinks(TestCase):
    def setUp(self):
        home = Path(__file__).resolve().parents[1] / "app" / "Home.py"
        self.app = AppTest.from_file(str(home), default_timeout=30).run()

    def query(self):
        self.assertFalse(self.app.exception)
        link, = self.app.get("link_button")
        url = urlsplit(link.proto.url)
        self.assertEqual(url.scheme, "https")
        self.assertEqual(url.netloc, "atharv-intelligence.github.io")
        self.assertEqual(url.path, "/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/")
        self.assertEqual(url.fragment, "players")
        return parse_qs(url.query, keep_blank_values=True)

    def test_display_order_and_excluded_names_survive_threshold_changes(self):
        app = self.app
        self.assertEqual(self.query(), {
            "batter": ["V Kohli"], "phase": ["Middle"], "innings": ["both"],
            "minimum": ["24"], "a": ["RA Jadeja"], "b": ["A Mishra"],
        })
        available = ["RA Jadeja", "PV Tambe", "A Mishra"]
        app.multiselect[2].set_value(available).run()
        app.slider[0].set_value(28).run()
        app.selectbox[2].select("A Mishra").run()
        query = self.query()
        self.assertEqual(query["available"], available)
        self.assertEqual((query["a"], query["b"]), (["A Mishra"], ["RA Jadeja"]))
        app.slider[0].set_value(134).run()
        self.assertEqual(self.query()["a"], ["RA Jadeja"])
        self.assertNotIn("b", self.query())
        app.slider[0].set_value(135).run()
        self.assertEqual(self.query(), {
            "batter": ["V Kohli"], "phase": ["Middle"], "innings": ["both"],
            "minimum": ["135"], "available": available,
        })

    def test_links_preserve_match_filters_or_explain_multiple_selections(self):
        app = self.app
        ground = "Punjab Cricket Association IS Bindra Stadium, Mohali"
        app.selectbox[1].select("All").run()
        app.radio[0].set_value("Chasing").run()
        app.multiselect[0].select(2016).run()
        app.multiselect[1].select(ground).run()
        query = self.query()
        self.assertEqual(query["phase"], ["All"])
        self.assertEqual(query["innings"], ["2"])
        self.assertEqual(query["venue"], [ground])
        self.assertEqual(query["season"], ["2016"])
        app.multiselect[1].select("M Chinnaswamy Stadium").run()
        self.assertFalse(app.get("link_button"))
        self.assertTrue(any("at most one season" in c.value for c in app.caption))
        app.multiselect[1].set_value([]).run()
        app.multiselect[0].select(2017).run()
        self.assertFalse(app.exception)
        self.assertFalse(app.get("link_button"))
        self.assertTrue(any("at most one season" in c.value for c in app.caption))
