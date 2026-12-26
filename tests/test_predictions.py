from unittest import TestCase

import pandas as pd
from sklearn.ensemble import RandomForestRegressor

from analytics.preprocessing import MATCH_PATH, load_data
from models.evaluation import FEATURES, fit_forest, split_seasons
from models.run_prediction import evaluate as evaluate_runs
from models.wicket_prediction import evaluate as evaluate_wickets


class TestHeldOutSeason(TestCase):
    def test_full_season_has_no_shared_matches_or_super_overs(self):
        matches = pd.read_csv(MATCH_PATH)
        train, test = split_seasons(load_data(), matches)
        recent = matches.loc[matches.season.gt(2017), "match_id"]
        self.assertFalse(recent.empty)
        self.assertFalse(train.match_id.isin(recent).any())
        self.assertFalse(test.match_id.isin(recent).any())
        self.assertTrue(set(train.match_id).isdisjoint(test.match_id))
        self.assertLess(train.date.max(), test.date.min())
        self.assertEqual((train.match_id.nunique(), len(train)), (577, 136530))
        self.assertEqual((test.match_id.nunique(), len(test)), (59, 13849))
        self.assertEqual(set(test.season), {2017})
        self.assertTrue(test.is_super_over.eq(0).all())
        self.assertEqual(test.bowler_wicket.sum(), 650)
        unseen = ~test.batsman.isin(train.batsman) | ~test.bowler.isin(train.bowler)
        self.assertEqual(unseen.sum(), 3613)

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
