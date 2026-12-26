from unittest import TestCase

import pandas as pd
from sklearn.ensemble import RandomForestRegressor

from analytics.preprocessing import MATCH_PATH, load_data
from models.evaluation import FEATURES, fit_forest, split_seasons
from models.run_prediction import evaluate as evaluate_runs
from models.wicket_prediction import evaluate as evaluate_wickets


class TestHeldOutSeason(TestCase):
    def test_holdouts_are_complete_disjoint_and_strictly_chronological(self):
        matches = pd.read_csv(MATCH_PATH)
        deliveries = load_data()
        for year, training, testing, wickets, unseen_count in [
            (2017, (577, 136530), (59, 13849), 650, 3613),
            (2025, (1095, 260759), (74, 17275), 830, 3183),
        ]:
            with self.subTest(year=year):
                train, test = split_seasons(deliveries, matches, year)
                self.assertEqual(set(train.match_id), set(matches.loc[matches.season.lt(year), "match_id"]))
                self.assertEqual(set(test.match_id), set(matches.loc[matches.season.eq(year), "match_id"]))
                self.assertTrue(set(train.match_id).isdisjoint(test.match_id))
                self.assertLess(train.date.max(), test.date.min())
                self.assertEqual((train.match_id.nunique(), len(train)), training)
                self.assertEqual((test.match_id.nunique(), len(test)), testing)
                self.assertTrue(train.is_super_over.eq(0).all())
                self.assertTrue(test.is_super_over.eq(0).all())
                self.assertEqual(test.bowler_wicket.sum(), wickets)
                unseen = ~test.batsman.isin(train.batsman) | ~test.bowler.isin(train.bowler)
                self.assertEqual(unseen.sum(), unseen_count)

    def test_missing_fixture_cannot_silently_shrink_the_test_season(self):
        matches = pd.read_csv(MATCH_PATH)
        deliveries = load_data()
        final = matches.loc[matches.date.eq("2025-06-03"), "match_id"]
        with self.assertRaisesRegex(ValueError, "no regulation deliveries"):
            split_seasons(deliveries.loc[~deliveries.match_id.isin(final)], matches)

    def setUp(self):
        self.train = pd.DataFrame({
            "over": [1, 1, 1, 8], "phase": ["Powerplay"] * 3 + ["Middle"],
            "batsman": "A", "bowler": "B", "batsman_runs": [0, 0, 1, 4],
            "bowler_wicket": [True, False, False, False],
        })
        self.test = self.train.iloc[[0, 3]].copy().assign(
            batsman="Debutant", bowler="New bowler", batsman_runs=[2, 4],
        )

    def test_held_out_players_never_enter_training_vocabulary(self):
        model = fit_forest(RandomForestRegressor, self.train, "batsman_runs")
        self.assertEqual(set(model.feature_names_in_), {"over", "phase", "batsman", "bowler"})
        encoded = model[0].transform(self.test[FEATURES])
        self.assertEqual(encoded.shape[0], 2)
        categories = model[0].named_transformers_["categories"].categories_
        self.assertEqual(categories[1].tolist(), ["A"])
        self.assertEqual(categories[2].tolist(), ["B"])

    def test_both_experiments_use_training_only_baselines(self):
        runs = evaluate_runs(self.train, self.test)
        self.assertAlmostEqual(runs["Training median"], 2.5)  # training median = 0.5
        self.assertAlmostEqual(runs["Training phase median"], 1.0)
        wickets = evaluate_wickets(self.train, self.test)
        brier, ap = wickets["Training prevalence"]
        self.assertAlmostEqual(brier, (0.75 ** 2 + 0.25 ** 2) / 2)
        self.assertAlmostEqual(ap, 0.5)
        self.assertAlmostEqual(wickets["Training phase rate"][0], (1 - 1 / 3) ** 2 / 2)
        self.assertGreaterEqual(runs["Random forest"], 0)
        self.assertTrue(0 <= wickets["Random forest"][0] <= 1)
