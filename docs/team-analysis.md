# How much difference could ten runs make?

Consider Bengaluru batting first against Punjab using the full 2025 season. In the death overs, Bengaluru scored **414 from 210 legal balls** across seven first innings. Punjab conceded **341 from 176** in six first innings. These totals cover all opponents. A match between the two teams can contribute to both records.

| First innings in 2025 | Bengaluru scored per over | Punjab conceded per over | League runs per over |
| --- | ---: | ---: | ---: |
| Powerplay, overs 1–6 | 9.35 | 8.21 | 9.63 |
| Middle, overs 7–15 | 8.30 | 8.90 | 8.76 |
| Death, overs 16–20 | 11.83 | 11.63 | 11.38 |

**The last five overs are worth a closer look.** Averaging the two unrounded rates puts this phase 0.34 runs per over above the league. Bengaluru also lost 20 wickets in those 210 balls, or 9.52 per 100 compared with 8.66 across the league. If I were planning that innings, I would review which batters were still in when those overs started before committing to a late push.

For a first pass, rank phases by the average of the two run rates minus the league rate for the same season, phase and innings. For each side, require at least three matches and 60 legal balls. These are screening choices. Playing conditions, schedule and which teams reached the last five overs can change the comparison.

## A controlled chase

Set a target of **191 runs to win**. Use seed 2025 and compare the same 5,000 simulated Punjab chases with the target raised and lowered by ten. Each trial has its own random sequence, so finishing a chase early does not change the next trial.

| Target to win | Punjab wins | Ties | Bengaluru wins | Punjab win share |
| ---: | ---: | ---: | ---: | ---: |
| 181 | 3,378 | 78 | 1,544 | 67.6% |
| 191 | 2,441 | 97 | 2,462 | 48.8% |
| 201 | 1,578 | 80 | 3,342 | 31.6% |

Moving from 191 to 201 changed the outcome of **863** successful chases. That measures sensitivity to the target under a fixed scoring process. Real batters would change their risk-taking. These figures do not measure the causal value of ten runs.

In full-match mode, the simulator first generates Bengaluru's innings and sets the target one run higher. The median first-innings score is **187**, with the 10th and 90th percentiles at **154 and 215**. Punjab wins 2,690 simulations, Bengaluru wins 2,250 and 60 end level. The example scorecard shows only trial one.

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
