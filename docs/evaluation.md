## Did the models beat simple rules in 2025?

**For runs, the simplest rule won.** On 17,275 deliveries in 74 held-out IPL matches, always estimating one run gave a mean absolute error of 1.194. The random forest missed by 1.319 runs per delivery on average.

**For wickets, the choice depends on what you measure.** The forest ranked wicket deliveries better than the phase rule, with average precision of 0.0712 versus 0.0589. The phase rule gave slightly better probability estimates by Brier score. That gap was only 0.000008 and its direction changed between the two test seasons. I kept the explorer focused on historical matchups.

| Test season | Method | Run MAE ↓ | Wicket Brier ↓ | Wicket average precision ↑ |
| --- | --- | ---: | ---: | ---: |
| 2025 | One value for all deliveries | **1.194038** | 0.045746 | 0.048046 |
| 2025 | One value per phase | 1.227728 | **0.045552** | 0.058880 |
| 2025 | Random forest | 1.318884 | 0.045560 | **0.071204** |
| 2017 | One value for all deliveries | **1.050762** | 0.044740 | 0.046935 |
| 2017 | One value per phase | 1.073363 | 0.044525 | 0.058160 |
| 2017 | Random forest | 1.161898 | **0.044516** | **0.068942** |

The simple rules use training medians for runs off the bat and training dismissal rates for wickets. MAE measures absolute error in runs. Brier measures the average squared difference between the predicted probability and the 0/1 outcome. Average precision rewards ranking wicket deliveries ahead of other deliveries. A constant score gives the test wicket rate as average precision.

### What went into each test?

| Train seasons | Training matches | Training deliveries | Test season | Test matches | Test deliveries | Wickets | Unseen player deliveries |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2008–2024 | 1,095 | 260,759 | 2025 | 74 | 17,275 | 830 | 3,183 |
| 2008–2016 | 577 | 136,530 | 2017 | 59 | 13,849 | 650 | 3,613 |

- Each experiment starts from scratch. The match index assigns complete fixtures to seasons. Training stops before the test year. The original 2017 run excludes every subsequent season. A match with no regulation deliveries triggers an error if it appears in the index for the selected period.
- Each row represents a regulation delivery attempt, including wides and no-balls. The target counts only striker dismissals credited to the bowler, including stumpings off wides and excluding run-outs. Only 4.80% of 2025 test deliveries met this definition. Predicting no wickets throughout would yield 95.20% accuracy.
- Inputs are over, phase, batter and bowler. The encoder learns categories only on training deliveries. An unseen player delivery involves a batter or bowler absent from training in that role. The corresponding encoded role contains all zeros.
- Both forests use 100 trees, maximum depth 12, at least 100 samples per leaf, square-root feature sampling and seed 42. The regressor estimates a mean, while MAE favors a median. The classifier returns probabilities without a decision threshold.

The scores weight every delivery equally. Deliveries within a match are related, and the two training periods overlap. Neither model observes field settings, the score or required run rate. These results cannot establish which bowler to select.

### Reproduce the results

Run from the project root after installing the requirements.

```bash
python -m models.run_prediction
python -m models.wicket_prediction
python -m models.run_prediction --season 2017
python -m models.wicket_prediction --season 2017
python -m unittest discover -s tests -p 'test_predictions.py' -v
```

Recorded with Python 3.11.7, pandas 3.1.2, NumPy 2.4.6 and scikit-learn 1.9.1. Data for 2018–2025 come from [Cricsheet](https://cricsheet.org/downloads/) under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/).
