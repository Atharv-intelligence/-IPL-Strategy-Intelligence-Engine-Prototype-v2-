## Did the forests beat simple rules in 2017?

**The simplest rule won on runs.** Always estimating one run, the training median, gave the lowest absolute error. The forest was off by 0.111 more runs per delivery on average.

**The forest ranked wicket deliveries better than a phase-only rule.** Its Brier score improved by just 0.000009 over that rule. One season gives little evidence that this small difference would persist. The matchup explorer uses historical counts only.

| Training method | Run MAE ↓ | Wicket Brier ↓ | Wicket average precision ↑ |
| --- | ---: | ---: | ---: |
| One value for all deliveries | **1.050762** | 0.044740 | 0.046935 |
| One value per phase | 1.073363 | 0.044525 | 0.058160 |
| Random forest | 1.161898 | **0.044516** | **0.068942** |

The simple rules use median batter runs and the share of deliveries with a credited dismissal, both calculated on training data. MAE measures absolute error in runs. Brier measures the mean squared difference between a probability and the 0/1 outcome. Average precision rewards ranking wicket deliveries ahead of other deliveries. Giving every delivery the same score yields the test wicket rate.

### How the test works

The explorer includes seasons through 2025. This benchmark stays fixed at 2008–2017 so its original scores remain reproducible. All later fixtures are excluded before training and evaluation.

- **Train** on 136,530 deliveries in 577 matches from 2008–2016. **Test** on all 13,849 deliveries in 59 matches from 2017. The split uses the match index because IDs start with 2017. No match crosses the split.
- Count each regulation delivery attempt, including wides and no-balls. Runs come off the bat. Dismissals count only wickets credited to the bowler against the striker, including stumpings off wides and excluding run-outs. Only 650 test deliveries (4.69%) met that definition. Calling every delivery a non-wicket would give 95.31% accuracy.
- The forests use the over, phase, batter and bowler. The encoder learns categories from training data only. A new player gets zeros for that role. The data contain 3,613 test deliveries with an unseen batter or bowler. Neither model observes field settings, the score or the required run rate.
- Both forests use 100 trees, maximum depth 12, at least 100 training samples per leaf, square-root feature sampling and seed 42. The regressor estimates a mean, while absolute error favors a median. The classifier supplies probabilities without a decision threshold.

### Reproduce the results

Run from the project root after installing the requirements.

```bash
python -m models.run_prediction
python -m models.wicket_prediction
python -m unittest discover -s tests -p 'test_predictions.py' -v
```

Recorded with Python 3.11.7, pandas 3.1.2, NumPy 2.4.6 and scikit-learn 1.9.1. The table reports one held-out season, with each delivery weighted equally. Deliveries within a match are related. These scores do not establish which bowler to select.
