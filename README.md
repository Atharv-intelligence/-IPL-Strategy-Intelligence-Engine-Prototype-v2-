# IPL Strategy Intelligence Engine · V2

**Who would you bowl to Virat Kohli in the middle overs?** Compare how quickly a batter scored against different bowlers, how often each bowler dismissed them, and how much history sits behind each number.

**[Player matchups](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/)** · **[Team tactics and match simulator](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#teams)** · [Case study](docs/case-study.md) · [Offline demo](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/raw/refs/heads/main/docs/ipl-matchups.zip)

The explorer covers **1,169 IPL matches from 2008 through 2025**, with 702 batters and 549 bowlers. [Open the 2025 season](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&minimum=20) to compare Kohli against PWH de Silva and YS Chahal in the middle overs. Both have 20 balls in this view. The usual 24-ball cutoff would hide both. Open the log to find Chahal’s 13 balls in the final.

The browser demo needs no login. For offline use, unzip the download and open `ipl-matchups.html` with JavaScript enabled.

**Copy matchup link** saves the displayed pair in order, the full shortlist, the ball minimum and the match filters. Open the match log or leave out a match before copying to share that evidence too. Links from the offline file open the public demo. If copying is unavailable, select the link shown below the filters.

![In overs 7–15 Kohli scored at 104.48 against Jadeja and 136.56 against Mishra. His overall rate for these overs was 124.87.](docs/kohli-middle-overs.svg)

## Who bowls the last over?

[Take the captain’s decision](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&target=191&runs=178&wickets=5&balls=114&bowler=B+Kumar#simulator). In this hypothetical 2025 chase, Punjab need 13 off six against Bengaluru. Pick **B Kumar**, **JR Hazlewood** or **Yash Dayal** and open **Compare bowling choices**. Each selection changes just one over in 5,000 simulated chases.

With seed 2025, Bengaluru won **57.36%** using the team mix and **53.32%** with Kumar. Dayal’s **57.96%** is close enough to the team mix that the difference could be simulation noise. Check that the bowler is available and has overs left. [See the model, samples and independent probability check](docs/team-analysis.md#who-bowls-the-next-over).

**Does the date cutoff change the bowling choice?** [Take the 16th over of the 2025 final](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473511&after=15&history=earlier&bowler=JR+Hazlewood&compareBowler=Yash+Dayal#simulator). With Punjab needing 72 off 30, Bengaluru won **93.74%** of simulations with JR Hazlewood and **92.60%** with Yash Dayal using only earlier dates. Switch to **Full season** and the order reverses. Each bowler had only four qualifying matches before the final. [Check the samples and uncertainty](docs/team-analysis.md#what-could-the-captain-know-on-match-day).

**Did knowing the next bowler help?** [Review the 2025 final](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473511&over=15#bowlerCheck) and select **Simulate this choice** to try another bowler at the same score. Across 15 qualifying matches, adding the recorded bowler brought seven estimates closer to the result, moved seven further away and left one unchanged. The team mix had slightly lower average error. [Verify the 15-match test](docs/team-analysis.md#testing-the-next-bowler).

## Which over changed the chase?

[Replay Rajasthan’s chase against Bengaluru](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473479&over=19#chaseCheck). Select overs **18** and **19**. Rajasthan went from needing 18 off 12 to needing 17 off six. Its share of successful team simulations fell from **69.44% to 12.86%** after a one-run, two-wicket over. That was the largest change between consecutive over-end estimates in the 55 chases tested.

Choose any of the 55 matches and select a bar pair. **Simulate with earlier dates** keeps the replay’s team and league records and lets you try a bowler with enough prior history. **Full season** includes the match itself and later games. [Check the scores, trial counts and assumptions](docs/team-analysis.md#which-over-changed-the-chase).

## What could ten more runs change?

[Open Team Tactics](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#teams) with Bengaluru batting first against Punjab in 2025. Compare scoring, wickets and dot balls by phase against the league. The final five overs stand out. Bengaluru scored 11.83 runs per over, but lost 9.52 wickets per 100 legal balls compared with the league’s 8.66. Both teams’ records cover all opponents.

With the default seed, [Punjab reached 191](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&target=191#teams) in **2,441 of 5,000** simulations. [Raise the target to 201](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&target=201#teams) and the same draws yield **1,578** successful chases. Switch to **Full match** to simulate both innings, swap the batting order or open the over-by-over scorecard. Each season from 2008 to 2025 has its own team list.

[Resume the 2025 final after 15 overs](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473511&after=15#simulator). At **119/4**, Punjab needed **72 from 30 balls**. Compare the actual 184/7 with one simulated finish, then change the score or wickets lost. **Review RCB bowlers for over 16** opens the defending side’s records for that phase. [See the assumptions and counts](docs/team-analysis.md#the-last-five-overs-of-the-2025-final).

Choose **Copy scenario link** to reopen the same teams, batting order, season, target, starting score, wickets, overs, random seed, phase chart, shortlist, history setting and bowler choices. The link opens the public browser version even when copied from Streamlit or the offline download. If clipboard access is unavailable, select the link shown below the button.

The simulator samples historical deliveries and holds the scoring process fixed as the target changes. In a [replay of 61 matches using only earlier dates](docs/team-analysis.md#how-well-did-the-score-ranges-hold-up), the simple historical median estimated first-innings scores slightly better. The simulation helps compare scenarios. Its win shares have no demonstrated predictive calibration.

[Did team history help after 15 overs?](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#chaseCheck) Across **55 chases in 2025**, the league-only simulator had a lower Brier score than the team model (0.0789 vs 0.0833). Leave out Punjab’s chase against Mumbai on 1 June and the gap falls from 0.0044 to 0.0006. Inspect any result or [reproduce the test](docs/team-analysis.md#testing-the-last-five-overs).

## Who could bowl the last five overs?

[Compare Bengaluru’s 2025 death bowlers when defending](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death#bowling). Among bowlers with at least 24 legal balls across three or more matches, **Yash Dayal** had the lowest economy (10.97) and **JR Hazlewood** took the most wickets per 100 balls (10.64). Each bowled in five matches. These records cover all opponents.

[Leave out the Rajasthan match](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death&omitMatch=1473479#bowling) and **B Kumar leads both measures**. At least one leader changes in four of seven checks. Untick unavailable bowlers, inspect a different match and use **Copy bowling link** to save both choices. [See the spells behind the change](docs/team-analysis.md#how-much-does-one-match-matter). Excluding a fixture changes the bowling comparison only. The simulator retains the full season.

## A decision you can check

Across all 18 seasons, **RA Jadeja** conceded 140 runs off Kohli’s bat in 134 balls across 19 matches. **A Mishra** conceded 127 in 93 across 15 matches. These are the two bowlers Kohli faced most in overs 7–15.

If the goal is to slow scoring, I’d review Jadeja’s spells first. Kohli scored **32.08 fewer runs per 100 balls** against him in this sample. Both bowlers dismissed Kohli three times, which gives us limited evidence for separating them on wicket-taking.

[Reproduce in SQLite](docs/sql.md) · [Check the tests](tests/test_explorer.py) · [Inspect the comparison logic](recommendation_engine/recommendations.py) · [Review the delivery rules](analytics/feature_engineering.py)

## Who would you use against Watson?

Select **SR Watson**, **Middle**, both innings and a **24-ball minimum**. Under **Available bowlers**, choose **A Mishra** and **RA Jadeja**. You decide who is available. The app has no current squad or fitness data.

| Bowler | Runs | Balls | Matches | Batting strike rate | Dismissals | Dismissals per 100 balls |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A Mishra | 79 | 67 | 12 | 117.91 | 5 | 7.46 |
| RA Jadeja | 57 | 44 | 6 | 129.55 | 3 | 6.82 |

**Mishra has the lower scoring rate, but removing either of two games reverses the result.** Watson took 17 off seven against Jadeja in match 410. [Leave out that match](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?example=watson#omission) and Jadeja’s figure becomes 40 off 37 (108.11), below Mishra’s 117.91. [Leave out match 533](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?batter=SR+Watson&phase=Middle&innings=both&minimum=24&available=A+Mishra&available=RA+Jadeja&a=A+Mishra&b=RA+Jadeja&omit=533#omission) instead and Jadeja’s figure becomes 38 off 33 (115.15).

In the browser, open **What changes without one match?** and select any fixture to see both recalculated rates. The main cards and log keep the original totals.

[Add PP Chawla](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?batter=SR+Watson&phase=Middle&innings=both&minimum=24&available=A+Mishra&available=RA+Jadeja&available=PP+Chawla&a=A+Mishra&b=RA+Jadeja#players) to compare wicket rates with scoring rates. He took three wickets in just 36 balls, but Watson scored 61 runs against him. The shortlist shows the lowest scoring rate and the most dismissals per 100 balls faced, including ties. It lists bowlers below the cutoff separately. The reference still covers all bowlers Watson faced under the match filters.

## Run the Streamlit app

Run these commands from the repository root using Python 3.11.

```bash
python -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m streamlit run app/Home.py
```

On Windows PowerShell, activate with `.venv\Scripts\Activate.ps1`. Player matchups read the [bundled delivery files](data/raw/) directly. Select **Team tactics and simulator** in the sidebar to run the same bundled dashboard as the public demo. No database setup or model training is required.

1. The explorer opens on **V Kohli**, **Middle**, and a **24-ball minimum**. The two largest qualifying samples appear first.
2. Change the batter, the phase, or either bowler. Switch to **Powerplay** to see how the available comparisons change.
3. Raise the minimum to **134** for Kohli in the middle overs. Only Jadeja remains. The reference rate still includes every bowler Kohli faced in the phase.

If fewer than two bowlers qualify, the browser and Streamlit offer the highest minimum that admits at least two. This is the second-largest count of balls faced among the bowlers in your selection. Ties are included. The button changes only the minimum and leaves your filters and shortlist intact. If fewer than two bowlers have any balls faced, widen the filters or add another bowler.

[Try the 2025 season at 24 balls](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025), then select **Compare at 20 balls**. Kohli faced 20 balls each from de Silva and Chahal in the middle overs. Both records still carry a small-sample warning.

Streamlit offers **Open this matchup in the public demo** when the browser can reproduce the selection. With multiple seasons or venues selected, the comparison stays in Streamlit.

### Does the comparison hold in a chase?

[Open Kohli’s chase comparison](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?batter=V+Kohli&phase=Middle&innings=2&minimum=24&a=RA+Jadeja&b=A+Mishra#players) in the middle overs with a 24-ball minimum.
Kohli scored 37 from 38 against Jadeja in four matches and 78 from 58
against Mishra in nine. Expand the match log to see dates, venues and
dismissals. The reference rate uses all 1,871 runs from 1,475 balls in
this selection. Pick one or more seasons and venues to narrow it further.

The [match index](data/raw/match_index.csv) contains the ID, season, date,
two teams and venue. The explorer checks that each delivery matches a unique
fixture and that both teams agree in either batting order. The log sorts by
date because the source IDs are not chronological.

Run `python -m unittest discover -s tests -v` to check the calculations and exercise the app controls.

## Cross-check the numbers in SQL

Run `python -m analytics.sqlite_check --inning 2 --min-balls 38` from the repository root. It uses Python’s standard library and an in-memory SQLite database. The [query](analytics/matchups.sql) calculates Kohli’s chase reference across all bowlers before applying the cutoff. The [walkthrough](docs/sql.md) explains the window function and how to check every matchup against the Python results.

For the Rajasthan chase, run `python -m analytics.bowling_check --match 1473479 --after 18`. The [bowling query](analytics/bowling_options.sql) rebuilds the score, checks who can return and separates a bowler’s figures from team runs and wickets. [Verify the simulation inputs in SQLite](docs/sql.md#check-the-next-bowler).

## Would a model improve the decision?

I trained the models on 1,095 matches from 2008–2024 and held out **all 74 matches from 2025**. Always estimating one run beat the random forest on mean absolute error (1.194 versus 1.319). The wicket forest ranked dismissals better than the phase rule, but the phase rule narrowly won on Brier score (0.045552 versus 0.045560). The explorer uses historical evidence. You can also rerun the original 2017 benchmark.

[See the held-out results and reproduction commands](docs/evaluation.md) · [Inspect the season split](models/evaluation.py) · [Check the leakage tests](tests/test_predictions.py)

## Rebuild the browser demo

If you change the simulator or its input data, run `python -m analytics.chase_backtest --export` first with Node.js 18 or newer installed. This refreshes the [55 chase results](docs/chase-replay.csv). The normal build reads the saved results.

Run `python -m analytics.build_demo` from the same environment. It refreshes the embedded records in [the browser page](docs/index.html) and bundles the stylesheet, stadium artwork and licensed fonts into one HTML file in `docs/ipl-matchups.zip`. The [builder](analytics/build_demo.py) uses the same scoring functions as Streamlit and stores totals per batter, bowler, match, innings and phase. The browser pools these totals, counts distinct matches and applies the ball cutoff. The offline version supports one season and one venue at a time, or all of either.

The same build regenerates `docs/team-data.js` from [team profiles](analytics/team_profiles.py) and embeds the [simulator](docs/simulator.js), [bowling comparisons](docs/bowling.js) and team controls in the ZIP. Run `node --test tests/simulator.cjs tests/bowling.cjs tests/next_over.cjs` to check the simulator and bowling decisions.

Run `node analytics/bowler_backtest.cjs` to check all 223 over-end decisions against the [saved results](docs/bowler-replay.csv). See [how to reproduce the comparison](docs/team-analysis.md#testing-the-next-bowler) before updating those results.

Use the palette icon to switch between Floodlights, Sunset and Day match without changing the selected players. The browser remembers the theme when local storage is available. The page serves [Inter](docs/assets/inter-LICENSE.txt) and [Barlow Condensed](docs/assets/barlow-LICENSE.txt) locally from [Fontsource](https://fontsource.org/). The ZIP includes both font licenses.

For an optional browser test with Node.js and Chrome installed, run `npm install --no-save --package-lock=false playwright` and `node tests/browser_demo.cjs`. It checks the local page at 320, 390 and 1280 pixels wide, including theme selection, reduced motion and match filters. To check the download, unzip it and pass the path to the extracted file as the final argument to `node tests/browser_demo.cjs`.

## What the figures mean

The two files contain 278,205 delivery records. The original 2008–2017 CSV contributes 150,460 and the 2018–2025 extension contributes 127,745. The extension uses [Cricsheet](https://cricsheet.org/downloads/) data under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/). See [data sources and rebuild instructions](data/README.md) for coverage, player aliases and treatment of interrupted games.

The analysis uses fixed windows of overs 1–6, 7–15 and 16–20, including in shortened innings. Chasing means the second innings. The filters do not adjust for field settings, required run rate or wickets remaining.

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
