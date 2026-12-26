# IPL Strategy Intelligence Engine · V2

**Who would you bowl to Virat Kohli in the middle overs?** Compare how quickly a batter scored against different bowlers, how often each bowler dismissed them, and how much history sits behind each number.

**[Open IPL Matchup Lab](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/)** · [Read the one-minute case study](docs/case-study.md) · [Download the offline demo](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/raw/refs/heads/main/docs/ipl-matchups.zip)

Start with Kohli, then [try Watson without match 410](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?example=watson#omission). The result for Watson reverses when you leave out that one match. The browser demo includes all 461 batters and needs no login. To use it offline, unzip the download and open `ipl-matchups.html` with JavaScript enabled.

![In overs 7–15 Kohli scored at 101.37 against Jadeja and 140.74 against Mishra. His overall rate for these overs was 125.93.](docs/kohli-middle-overs.svg)

## A decision you can check

In the bundled IPL records, **RA Jadeja** conceded 74 runs off Kohli’s bat in 73 balls across 10 matches. **A Mishra** conceded 114 in 81 across 11 matches. These are the two bowlers Kohli faced most in overs 7–15.

If the goal is to slow scoring, I’d review Jadeja’s spells first. Kohli scored **39.37 fewer runs per 100 balls** against him in this sample. Both matchups get the same broad “Balanced” label, which is why the explorer puts the figures side by side. With only two dismissals against Jadeja and one against Mishra, there’s little evidence to separate them on wicket-taking alone.

[Reproduce in SQLite](docs/sql.md) · [Check the tests](tests/test_explorer.py) · [Inspect the comparison logic](recommendation_engine/recommendations.py) · [Review the delivery rules](analytics/feature_engineering.py)

## Who would you use against Watson?

Select **SR Watson**, **Middle**, both innings and a **24-ball minimum**. Under **Available bowlers**, choose **A Mishra** and **RA Jadeja**. You decide who is available. The app has no current squad or fitness data.

| Bowler | Runs | Balls | Matches | Batting strike rate | Dismissals | Dismissals per 100 balls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A Mishra | 51 | 46 | 8 | 110.87 | 1 | 2.17 |
| RA Jadeja | 57 | 44 | 6 | 129.55 | 3 | 6.82 |

**For containment, review Mishra’s spells first. For wickets, review Jadeja’s.** The evidence is thin. In the match log, Watson took 17 off seven against Jadeja in match 410. Without that match, Jadeja’s figure becomes 40 off 37 (108.11), below Mishra’s 110.87. The explorer repeats this check for every match in the displayed pair, removing it from both records together. It keeps the pair fixed even if the remaining sample falls below the cutoff.

In the browser, open **What changes without one match?** and select any fixture to see both recalculated rates. The main cards and log keep the original totals.

Add **PP Chawla** to see why the denominator matters. He also took three wickets, in just 36 balls, but Watson scored 61 runs against him. The shortlist shows the lowest scoring rate and the most dismissals per 100 balls faced, including ties. It lists bowlers below the cutoff separately. The reference still covers all bowlers Watson faced under the match filters.

## Run the Streamlit app

Run these commands from the repository root using Python 3.11.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m streamlit run app/Home.py
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1`. The app uses [the included deliveries file](data/raw/deliveries%20%282%29.csv). No database setup or model training is required.

1. The explorer opens on **V Kohli**, **Middle**, and a **24-ball minimum**. The two largest qualifying samples appear first.
2. Change the batter, the phase, or either bowler. Switch to **Powerplay** to see how the available comparisons change.
3. Raise the minimum to **81** for Kohli in the middle overs. Only Mishra remains. The reference rate still includes every bowler Kohli faced in the phase.

### Does the comparison hold in a chase?

Choose **V Kohli**, **Middle**, **Chasing** and a **24-ball minimum**.
Kohli scored 37 from 38 against Jadeja in four matches and 69 from 51
against Mishra in seven. Expand the match log to see dates, venues and
dismissals. The reference rate uses all 1,063 runs from 842 balls in
this selection. Pick one or more seasons and venues to narrow it further.

The [match index](data/raw/match_index.csv) contains the ID, season, date,
two teams and venue from the original IPL matches file (`matches (1).csv`).
The explorer checks that each delivery matches a unique fixture and that
both teams agree in either batting order. Match IDs start with 2017 in this
file, so the log sorts by date. Venue labels follow the source as supplied.

Run `python -m unittest discover -s tests -v` to check the calculations and exercise the app controls.

## Cross-check the numbers in SQL

Run `python -m analytics.sqlite_check --inning 2 --min-balls 38` from the repository root. It uses Python’s standard library and an in-memory SQLite database. The [query](analytics/matchups.sql) calculates Kohli’s chase reference across all bowlers before applying the cutoff. The [walkthrough](docs/sql.md) explains the window function and how to check every matchup against the Python results.

## Would a model improve the decision?

I tested two Random Forest models on all **59 matches from 2017** after training on 577 earlier matches. For runs off the bat, predicting the training median of one run beat the forest (1.051 versus 1.162 mean absolute error). For bowler-credited dismissals, the forest barely improved on the phase baseline (0.044516 versus 0.044525 Brier score). The explorer therefore shows historical evidence only.

[See the held-out results and reproduction commands](docs/evaluation.md) · [Inspect the season split](models/evaluation.py) · [Check the leakage tests](tests/test_predictions.py)

## Rebuild the browser demo

Run `python -m analytics.build_demo` from the same environment. It refreshes the embedded records in [the browser page](docs/index.html) and bundles the stylesheet, stadium artwork and licensed fonts into one HTML file in `docs/ipl-matchups.zip`. The [builder](analytics/build_demo.py) uses the same scoring functions as Streamlit and stores totals per batter, bowler, match, innings and phase. The browser pools these totals, counts distinct matches and applies the ball cutoff. The offline version supports one season and one venue at a time, or all of either.

Use the palette icon to switch between Floodlights, Sunset and Day match without changing the selected players. The browser remembers the theme when local storage is available. The page serves [Inter](docs/assets/inter-LICENSE.txt) and [Barlow Condensed](docs/assets/barlow-LICENSE.txt) locally from [Fontsource](https://fontsource.org/). The ZIP includes both font licenses.

For an optional browser test with Node.js and Chrome installed, run `npm install --no-save --package-lock=false playwright` and `node tests/browser_demo.cjs`. It checks the local page at 320, 390 and 1280 pixels wide, including theme selection, reduced motion and match filters. To check the download, unzip it and pass the path to the extracted file as the final argument to `node tests/browser_demo.cjs`.

## What the figures mean

The source contains 150,460 delivery records across 636 matches from 2008 to 2017. Player names follow the file. The analysis uses fixed windows of overs 1–6, 7–15 and 16–20, including in shortened innings. Chasing means the second innings. The filters do not adjust for field settings, required run rate or wickets remaining.

The reference strike rate is **100 × total batter runs ÷ total balls faced** in the chosen phase, calculated before filtering bowlers. The 24-ball default is an adjustable display filter. It does not establish statistical confidence.

The shortlist flags every leader with fewer than 24 balls or five matches, even when the comparison cards show other bowlers. Try **V Kohli** in the middle overs with **RA Jadeja**, **A Mishra** and **PV Tambe**. Tambe leads on dismissals per 100 balls (3.70), but that rate comes from just one dismissal in 27 balls across four matches.

The batter’s signal is **Dangerous** below a strike rate of 100 with at least one bowler dismissal, **Favorable** above 140 without a dismissal, and **Balanced** otherwise. The rules describe historical outcomes and cannot predict the next delivery.

## How deliveries are counted

The matchup tables and leaderboards exclude Super Overs. A wide does not count
as a ball faced. A no-ball counts for batting strike rate, but neither a wide
nor a no-ball counts as a legal ball for bowling economy. Economy charges the
bowler for runs off the bat, wides and no-ball extras, excluding byes and leg byes.

Dismissals count only when the striker is out caught, caught and bowled, bowled,
lbw, stumped or hit wicket. A run-out earns no bowler credit. A stumping off a
wide can count even when the pair has no balls faced. In that case the batting
strike rate is undefined, and the pair is excluded from rate-based rankings.

## Explore the code

- [Streamlit app](app/Home.py) opens the matchup explorer, league leaders, model notes and methodology.
- [Analytics](analytics/) calculates rates and counts from the delivery records.
- [Offline experiments](models/) compare runs and dismissals against training-only baselines.
- [SQLite setup](database/db_setup.py) is optional and replaces the local `deliveries` table when run.
