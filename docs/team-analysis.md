# How much difference could ten runs make?

Consider Bengaluru batting first against Punjab using the full 2025 season. In the death overs, Bengaluru scored **414 from 210 legal balls** across seven first innings. Punjab conceded **341 from 176** in six first innings. These totals cover all opponents. A match between the two teams can contribute to both records.

| First innings in 2025 | Bengaluru scored per over | Punjab conceded per over | League runs per over |
| --- | ---: | ---: | ---: |
| Powerplay, overs 1–6 | 9.35 | 8.21 | 9.63 |
| Middle, overs 7–15 | 8.30 | 8.90 | 8.76 |
| Death, overs 16–20 | 11.83 | 11.63 | 11.38 |

**The last five overs are worth a closer look.** Averaging the two unrounded rates puts this phase 0.34 runs per over above the league. Bengaluru also lost 20 wickets in those 210 balls, or 9.52 per 100 compared with 8.66 across the league. If I were planning that innings, I would review which batters were still in when those overs started before committing to a late push.

For a first pass, rank phases by the average of the two run rates minus the league rate for the same season, phase and innings. For each side, require at least three matches and 60 legal balls. These are screening choices. Playing conditions, schedule and which teams reached the last five overs can change the comparison.

## Bowling when defending

[Open Bengaluru’s second-innings bowling records](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death#bowling) for overs 16–20. Three of eight bowlers met the minimum of 24 legal balls across at least three matches in this phase in 2025. The records include all opponents.

| Bowler | Matches | Legal balls | Runs charged | Wickets | Dots | Economy | Wickets per 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| B Kumar | 6 | 48 | 104 | 3 | 11 | 13.00 | 6.25 |
| JR Hazlewood | 5 | 47 | 89 | 5 | 19 | 11.36 | 10.64 |
| Yash Dayal | 5 | 35 | 64 | 3 | 6 | 10.97 | 8.57 |

Dayal conceded fewer runs per over. Hazlewood took wickets more often and delivered a higher share of dots. The difference is fragile. One more wicket in Dayal’s 35 balls would take his rate to 11.43 per 100, ahead of Hazlewood. Review the batters at the crease, the playing XI and overs left before choosing a bowler.

Economy is six times runs charged divided by legal balls. Dayal conceded 58 off the bat, five wides and one no-ball for 64 charged runs. A bye and two leg-byes brought the team total off his deliveries to 67. Penalty runs also stay in team totals. Wickets count only bowler dismissals, including a stumping on a wide. Dots require a legal delivery with zero team runs. Rows with no legal balls retain counts and show dashes for rates.

The cutoffs screen short records and do not guarantee a stable ranking. The cards compare unrounded rates, retain ties and require two selected bowlers meeting both minimums. Smaller samples remain visible in the table. Unticking bowlers changes only this comparison. The simulator draws from the full team record. Changing teams, season, innings or phase restores all qualifying bowlers.

## A controlled chase

Set a target of **191 runs to win**. Use seed 2025 and compare the same 5,000 simulated Punjab chases with the target raised and lowered by ten. Each trial has its own random sequence, so finishing a chase early does not change the next trial.

| Target to win | Punjab wins | Ties | Bengaluru wins | Punjab win share |
| ---: | ---: | ---: | ---: | ---: |
| 181 | 3,378 | 78 | 1,544 | 67.6% |
| 191 | 2,441 | 97 | 2,462 | 48.8% |
| 201 | 1,578 | 80 | 3,342 | 31.6% |

Moving from 191 to 201 changed the outcome of **863** successful chases. That measures sensitivity to the target under a fixed scoring process. Real batters would change their risk-taking. These figures do not measure the causal value of ten runs.

In full-match mode, the simulator first generates Bengaluru's innings and sets the target one run higher. The median first-innings score is **187**, with the 10th and 90th percentiles at **154 and 215**. Punjab wins 2,690 simulations, Bengaluru wins 2,250 and 60 end level. The example scorecard shows only trial one.

## How well did the score ranges hold up?

**The historical median was slightly closer to the actual scores.** In a separate replay of the 2025 season, the simulator's middle 80% range contained only 40 of 61 first-innings totals (65.6%). Nine scores fell below the range and 12 above it.

| Estimate using only earlier dates | Mean absolute error | Scores inside P10–P90 | Mean range width |
| --- | ---: | ---: | ---: |
| Median of 5,000 simulated first innings | 29.28 runs | 40/61 | 59.03 runs |
| Median of earlier first-innings totals | 28.56 runs | 48/61 | 80.46 runs |

For each match date I rebuilt the team and league profiles from completed first innings and their fixtures on earlier dates in 2025. Both games of a doubleheader use the same history. The simulator knows who bats first. It uses the same 120-event smoothing and seed 2025 as the dashboard. The benchmark uses the median and empirical 10th and 90th percentiles of those earlier totals. Coverage includes both endpoints.

The data contains 74 matches. I counted an innings as complete at 120 legal balls or ten wickets. Two first innings ended earlier (1473471 and 1473495). A shortened or absent chase does not disqualify a completed first innings. The ten-match minimum for earlier history leaves 11 warm-up games because both games on March 30 had just nine earlier matches. The remaining 61 start on March 31.

For the June 3 final the simulator used 71 earlier completed first innings. Its median was 192 with a range of 163–220. Bengaluru scored 190. The interactive dashboard uses the entire season, including that match, so its median differs.

The wider historical ranges covered more scores. The error difference is small, the test spans one season, and this check only evaluates first-innings scores. It cannot establish how reliable the win shares are.

Run the [backtest](../analytics/simulator_backtest.py) with Python and Node.js 18 or newer. Add `--matches` to inspect each match. The [tests](../tests/test_simulator_backtest.py) reconcile prior runs, wickets and legal balls for every date.

```bash
python -m analytics.simulator_backtest
```

## Model and assumptions

- [Team profiles](../analytics/team_profiles.py) group regulation deliveries by season, batting or bowling side, innings and phase. A delivery records team runs (including extras), whether the ball is legal, and whether a team wicket fell. These outcomes stay together. Run-outs and retired out count. Retired hurt does not. A dot is a legal delivery with zero team runs.
- [The simulator](simulator.js) draws each delivery independently. Let `L(e)` be the share of league deliveries with outcome `e` in this season, innings and phase. For each side use `(count(e) + 120 × L(e)) / (deliveries + 120)`, then average the two sides with equal weights. This adds the equivalent of 120 **recorded events**, including illegal balls, to each sample. A missing team phase uses the league distribution. The smoothing weight is a heuristic.
- Overs advance on legal balls. Wides and no-balls still add runs. An innings ends at 10 wickets, 120 legal balls or a winning score. Ties stand. The chart records cumulative runs after each over and at a partial finish.
- Shortened games contribute recorded balls to their usual phases. The simulation always allows 20 overs per side. It has no player selection, venue effects, free-hit state, rain adjustments or response to the required rate. The season includes the final. These frequencies have **no demonstrated predictive calibration**. They are separate from the held-out [model experiments](evaluation.md).

## Reproduce the numbers

Use the project Python environment and Node.js 18 or newer from the repository root. These scripts need no npm packages. The pipeline sends just the selected season to Node.

```bash
python -m unittest discover -s tests -p 'test_team_profiles.py'
node --test tests/simulator.cjs
python -c '
import json
import pandas as pd
from analytics.preprocessing import load_data, MATCH_PATH
from analytics.team_profiles import export_profiles
print(json.dumps(export_profiles(load_data(), pd.read_csv(MATCH_PATH))["2025"]))
' | node -e '
const season = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const {simulate} = require("./docs/simulator.js");
for (const target of [null, 181, 191, 201]) {
  const {firstWins, secondWins, ties, scores} = simulate(
    season, "Royal Challengers Bengaluru", "Punjab Kings", {seed: 2025, trials: 5000, target}
  );
  console.log({target, firstWins, secondWins, ties, scores});
}'
```

The [accounting tests](../tests/test_team_profiles.py) reconcile the team and league event counts against the raw deliveries. The [simulator tests](../tests/simulator.cjs) cover phase boundaries, ties, extras, wickets, early finishes and matched draws. See the [source notes](../data/README.md) for match coverage.
