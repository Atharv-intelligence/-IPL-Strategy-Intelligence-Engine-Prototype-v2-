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

The cutoffs screen short records and do not guarantee a stable ranking. The cards compare unrounded rates, retain ties and require two selected bowlers meeting both minimums. Smaller samples remain visible in the table. Unticking a bowler also removes that option for a simulated over when the defending team and phase match. The team mix still uses all its deliveries. Changing teams, season, innings or phase restores all qualifying bowlers.

### How much does one match matter?

[Leave out Bengaluru’s match against Rajasthan on 24 April](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death&omitMatch=1473479#bowling). In overs 16–20, B Kumar conceded 22 off six legal balls, while JR Hazlewood took three wickets for seven runs. Leaving out that fixture removes both spells and Dayal’s from the same comparison.

| Bowler | Excluded balls / runs / wickets | Balls left | Runs left | Wickets left | Economy | Wickets per 100 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| B Kumar | 6 / 22 / 0 | 42 | 82 | 3 | **11.71** | **7.14** |
| JR Hazlewood | 12 / 7 / 3 | 35 | 82 | 2 | 14.06 | 5.71 |
| Yash Dayal | 6 / 4 / 1 | 29 | 60 | 2 | 12.41 | 6.90 |

The three bowlers appeared in **seven distinct matches** in this phase. Leaving out one match at a time changes the economy leader three times and the wicket-rate leader twice. The Rajasthan match changes both, so four distinct matches change at least one leader. I’d review those spells before drawing a conclusion about who should bowl.

The check keeps the original shortlist fixed, removes every selected bowler’s contribution to that fixture and recalculates rates from the remaining totals. A change includes a new tie, a broken tie or the loss of all credited wickets. A bowler with no legal balls left makes the check inconclusive. The dashboard flags remaining samples below the original cutoffs. For example, [omitting 3 May](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death&omitMatch=1473489#bowling) leaves Dayal with only 23 legal balls. This describes dependence on specific matches. It cannot isolate the effects of opponents, fields or match pressure.

The [Python tests](../tests/test_team_profiles.py) reconcile each spell with the raw deliveries. The [browser calculation tests](../tests/bowling.cjs) independently add up the remaining spells in all 6,646 checks across the default shortlists. Run `node --test tests/bowling.cjs` from the repository root.

## Who bowls the next over?

[Choose a bowler for Bengaluru](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&target=191&runs=178&wickets=5&balls=114&bowler=B+Kumar#simulator). Punjab are 178/5 after 19 overs and need 191 to win. This is a hypothetical score. With the 2025 season and seed 2025, the same 5,000 trial sequences give the following results.

| Bowler for over 20 | Legal balls / matches | Bengaluru wins | Ties | Punjab wins | Bengaluru win share | Change vs team mix |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Team mix | 184 / 7 | 2,868 | 343 | 1,789 | 57.36% | — |
| B Kumar | 48 / 6 | 2,666 | 364 | 1,970 | 53.32% | −4.04 points |
| JR Hazlewood | 47 / 5 | 2,744 | 342 | 1,914 | 54.88% | −2.48 points |
| Yash Dayal | 35 / 5 | 2,898 | 326 | 1,776 | 57.96% | +0.60 points |

**How much weight should Dayal’s lead carry?** His advantage is smaller than the estimated simulation error of 0.89 percentage points. An independent calculation that sums all possible finishes under this model gives 57.56% for Dayal and 57.69% for the team mix. The order reverses. I’d treat them as close, then check the batters, the previous bowler and each player’s overs remaining.

**Try another situation.** Choose **Chase a target**. The list uses the defending team’s second-innings records in the phase of the next complete over, with at least 24 legal balls across three matches. At 15.0 the choice applies to over 16. At 15.2 the team mix finishes that over and the choice applies to over 17 if the chase is still alive. From 19.1 onwards no new over can start. Wides and no-balls count toward the score without using up a legal ball. At six legal balls the team mix resumes.

**How the decision enters the model.** The batting half of the [simulator](simulator.js) stays the same. Let D be the usual league-smoothed distribution for the defending side. For a bowler with N recorded deliveries in this phase, replace the bowling half for one over with `(bowler event counts + 60 × D) / (N + 60)`. The 60-event weight is a modelling choice that limits the influence of short samples. Dayal’s 37 deliveries account for 37/97 of that bowling half. We use the actual team score and wickets on those deliveries, including byes and run-outs. In his case that gives 67 runs and four team wickets, compared with 64 runs charged and three wickets credited to him.

**Uncertainty.** Each paired trial uses the same seed and random draws by delivery index. A different number of illegal deliveries can shift the draw used at a later legal ball. The displayed change averages the difference between two defending-win indicators. The standard error is the sample standard deviation of those differences divided by the square root of 5,000. We flag gaps within two standard errors. This describes sampling noise only. Player records are small and cover all opponents in the chosen period. In the [test of the recorded next bowler](#testing-the-next-bowler), adding the bowler did not reduce average error. The comparison cannot establish what would have happened with a different bowler.

The [delivery tests](../tests/test_team_profiles.py) verify the individual event counts. The [next-over tests](../tests/next_over.cjs) reproduce the table and compare 50,000 trials per option with exact enumeration for this final over.

```bash
python -m unittest discover -s tests -p 'test_team_profiles.py'
node --test tests/next_over.cjs
```

## A controlled chase

Set a target of **191 runs to win**. Use seed 2025 and compare the same 5,000 simulated Punjab chases with the target raised and lowered by ten. Each trial has its own random sequence, so finishing a chase early does not change the next trial.

| Target to win | Punjab wins | Ties | Bengaluru wins | Punjab win share |
| ---: | ---: | ---: | ---: | ---: |
| 181 | 3,378 | 78 | 1,544 | 67.6% |
| 191 | 2,441 | 97 | 2,462 | 48.8% |
| 201 | 1,578 | 80 | 3,342 | 31.6% |

Moving from 191 to 201 changed the outcome of **863** successful chases. That measures sensitivity to the target under a fixed scoring process. Real batters would change their risk-taking. These figures do not measure the causal value of ten runs.

In full-match mode, the simulator first generates Bengaluru's innings and sets the target one run higher. The median first-innings score is **187**, with the 10th and 90th percentiles at **154 and 215**. Punjab wins 2,690 simulations, Bengaluru wins 2,250 and 60 end level. The example scorecard shows only trial one.

## The last five overs of the 2025 final

[Resume the final at 119/4](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473511&after=15#simulator). Bengaluru made 190/9 in match 1473511. After 15 overs Punjab needed 72 runs from 30 balls, or 14.40 per over. Bengaluru conceded 11.28 per over when defending in overs 16–20 across all opponents that season. Check which bowlers contributed to that figure using **Review RCB bowlers for over 16**.

The real chase added 65 runs for three wickets and ended at **184/7**, six runs behind Bengaluru. The [build](../analytics/build_demo.py) calculates each over-end score from the deliveries. The [raw-data test](../tests/test_final_checkpoint.py) independently checks all six points on the chart. The actual line appears only for this match setup, target and starting score.

| From 119/4 after 15 overs | Runs needed | Punjab wins in 5,000 trials | Ties |
| --- | ---: | ---: | ---: |
| Target 181 | 62 | 1,333 (26.7%) | 133 |
| Target 191 | 72 | 354 (7.1%) | 73 |
| Target 201 | 82 | 53 (1.1%) | 18 |

The three targets use the same draws with seed 2025. Each trial starts at the supplied score. The overs already played are fixed. The first trial for 191 ends at 180/8. The simulation samples the full season, including the final, so **7.1% describes simulated finishes only**. The tests below use only records available before each match date.

For a different situation, select **Chase a target** and enter the winning score, current runs, wickets lost and overs played. In cricket notation 15.2 means 92 legal balls, leaving 28. Shared links store the legal ball count. **Start at 0/0** clears the starting score, wickets and overs while keeping the target. A tenth wicket, the 120th legal ball or reaching the target ends play. Fewer wickets in hand can shorten a trial, but wickets in hand do not alter the delivery distribution. Choosing a bowler changes the bowling record for one over only.

## What could the captain know on match day?

[Choose the 16th over of the 2025 final](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473511&after=15&history=earlier&bowler=JR+Hazlewood&compareBowler=Yash+Dayal#simulator). Punjab are 119/4 chasing 191. Hazlewood and Dayal have each bowled two overs. Both can return. Keep the score and seed fixed and switch between **Earlier dates** and **Full season**.

| RCB defending 72 off 30 | Hazlewood | Dayal | Difference | Standard error of difference |
| --- | ---: | ---: | ---: | ---: |
| Earlier dates | 4,687 wins (93.74%) | 4,630 (92.60%) | +1.14 points | 0.32 points |
| Full season | 4,522 wins (90.44%) | 4,555 (91.10%) | −0.66 points | 0.35 points |

Each row uses 5,000 paired trials with seed 2025. Only over 16 uses the chosen bowler. In the earlier sample, Bengaluru won with Hazlewood alone in 160 pairs and Dayal alone in 103. The 57-win difference favours Hazlewood in this simulation. The full-season gap goes the other way and falls within two standard errors. These errors measure simulation noise. Four earlier matches per bowler give little evidence about how either would perform in another game.

**Earlier dates** uses standard 2025 chases strictly before match day, so both games of a doubleheader share the same history. Before 3 June, 68 matches supplied 1,541 death-over deliveries, including 120 with Punjab batting and 160 with Bengaluru defending. [Verify the bowler records in SQLite](sql.md#check-the-next-bowler). The score and overs used come from the current match through over 15. The actual finish is shown separately. **Full season** also includes the final and games outside the standard-chase sample, so the change cannot be attributed to the final alone.

**How often can you compare two bowlers?** Across 223 scores in 55 replays, 19 had at least two eligible bowlers using earlier dates, 31 had one and 173 had none. The team mix still works when no individual qualifies. For example, [Rajasthan need 18 off 12 on 24 April](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473479&after=18&history=earlier#simulator). Hazlewood had 23 earlier legal balls and Dayal had 11. Both fall short of 24. Kumar had 24 but had already used all four overs in this match. Switch to **Full season** to see how the shortlist changes.

The [delivery checks](../tests/test_replay_history.py) rebuild all 55 prior records. The [simulation checks](../tests/next_over.cjs) reproduce the team-only replay at every active score and verify the paired calculation. Editing the score or removing the match limits starts a custom full-season chase. Phase and bowling tables outside the simulator always describe the full season.

## Who can bowl the 19th?

[Take over Bengaluru’s defence on 24 April 2025](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473479&after=18&bowler=JR+Hazlewood#simulator). Rajasthan are 188/5 chasing 206 in match 1473479. B Kumar finished his fourth over moments ago. Two bowlers who have already bowled in this chase meet the death-over sample requirement and can return. Change the selection to see how often Bengaluru defend 18 off 12.

| Over 19 | Overs used | Bengaluru wins in 5,000 | Win share | Change vs team mix | Simulation error¹ |
| --- | ---: | ---: | ---: | ---: | ---: |
| Team mix | — | 1,241 | 24.82% | — | — |
| JR Hazlewood | 3 | 1,219 | 24.38% | −0.44 points | 0.61 points |
| Yash Dayal | 2 | 1,207 | 24.14% | −0.68 points | 0.59 points |

¹ Standard error of each change relative to the team mix, with seed 2025. Both changes fall within two standard errors. These trials give little reason to prefer one bowler. Only over 19 changes. Over 20 uses the team mix, so the model gives no credit for saving a particular player for the last over.

**How the shortlist works.** The [2025 IPL playing conditions](https://documents.iplt20.com/bcci/documents/1744793798426_1742708035368_Match_Playing_Conditions.pdf#page=28) set a four-over limit for a full innings and count a split over against each participant (13.9). [Clause 17.6](https://documents.iplt20.com/bcci/documents/1744793798426_1742708035368_Match_Playing_Conditions.pdf#page=34) rules out anyone who bowled any part of the previous over. The [picker](bowling.js) counts recorded overs through the selected score. It never checks who actually came on next to build the list. In this example it uses full-season data for the sample threshold and the simulation, including the match being explored.

**What the data can establish.** Across 223 decisions there are 603 player options meeting the sample minimum. The over limits rule out 212. Another 73 involve someone who has yet to bowl in the chase. We set those aside because the season records alone cannot confirm the lineup. This conservative filter leaves 318 choices across 194 scores. At the other 29 the simulator shows the team mix. A late first spell remains possible, and fitness or substitutions may rule out a listed bowler.

**Try another chase.** Open a [replay](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473479&over=19#chaseCheck), choose an over and press **Simulate with earlier dates** or **Try this score with full-season data**. **Copy scenario link** keeps the match, over, history setting and bowler choices. **Remove match limits** keeps the score and lets you try a hypothetical bowling plan. Changing the teams or score also switches to a custom chase. The [raw checks](../tests/test_replay_history.py) reconstruct the spells, and the [browser engine tests](../tests/bowling.cjs) check split overs, exclusions and every active score.

### Comparing two bowlers directly

[Put Hazlewood and Dayal side by side](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473479&after=18&bowler=JR+Hazlewood&compareBowler=Yash+Dayal#simulator). Choose a bowler under **Your pick**, then use **Compare with** to select another eligible bowler. **Swap** reverses the comparison. **Copy scenario link** saves both choices and the seed. With only one eligible bowler, the comparison uses the team mix.

The simulator plays each chase twice with the same random draws. Only the bowler for over 19 changes. In 5,000 pairs with seed 2025, Bengaluru won with both options 677 times, only with Hazlewood 542 times, only with Dayal 530 times and with neither 3,251 times. A regulation tie counts as a win for neither team.

The difference is **(542 − 530) / 5,000 = 0.24 percentage points** in Hazlewood’s favour. Each pair contributes +1, −1 or 0 to the win difference. Using those paired results gives a standard error of `100 × sqrt(((542 + 530) / 5000 − (12 / 5000)²) / 4999)`, or **0.65 percentage points**. The gap is too small to distinguish from simulation noise. The [tests](../tests/next_over.cjs) check both directions and the treatment of ties.

This error measures variation from random draws only. Both records include the match itself and later games. These simulations cannot establish what would have happened if a different bowler had come on.

## Which over changed the chase?

[Replay the 24 April chase](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473479&over=19#chaseCheck). Rajasthan needed 40 off 18 against Bengaluru. The 18th over brought 22 runs. The 19th brought one run and two wickets. Rajasthan finished on 194/9 chasing 206.

| After over | Bowler in that over | Rajasthan | Needed | Team + league wins | League-only wins |
| ---: | --- | ---: | ---: | ---: | ---: |
| 17 | JR Hazlewood | 166/5 | 40 off 18 | 914 (18.28%) | 921 (18.42%) |
| 18 | B Kumar | 188/5 | 18 off 12 | 3,472 (69.44%) | 3,515 (70.30%) |
| 19 | JR Hazlewood | 189/7 | 17 off 6 | 643 (12.86%) | 580 (11.60%) |

**The team model’s win share fell by 56.58 percentage points in one over.** This was the largest absolute change among 168 consecutive pairs of active scores. The [bowling comparison](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?season=2025&innings=2&phase=Death&omitMatch=1473479#bowling) shows how much this game influenced Bengaluru’s season figures. The replay measures the difference between two match situations. It cannot tell us how another bowler would have done.

The chart covers 55 active chases after over 15, 51 after 16, 47 after 17, 42 after 18 and 28 after 19. At each of these 223 scores, the [engine](simulator.js) restarts both models for 5,000 trials using seed 2025. Only regulation deliveries in overs 16–20 of standard chases on earlier dates enter the distributions. In the example, 40 earlier games supplied 848 league deliveries, including 122 with Rajasthan batting and 98 with Bengaluru bowling. The two team samples can overlap. A missing team sample uses league frequencies.

The recorded finish appears separately, including ties, all-outs and part overs. No estimate is made once play ends. Later scores in the same match are related, so the model comparison below uses just one score per match. The [delivery checks](../tests/test_replay_history.py) reconstruct the scorecards, bowlers and event counts. The [simulator checks](../tests/simulator.cjs) compare both models with the regular simulation engine at every active score.

```bash
python -m unittest discover -s tests -p 'test_replay_history.py'
node --test tests/simulator.cjs
```

## Testing the next bowler

Does knowing who starts the next over improve the estimate of an outright defence? In the **15 qualifying matches**, the team mix had slightly lower average error. Adding the bowler helped in seven matches, hurt in seven and left one estimate unchanged. Nine defending sides won and six targets were reached.

| Estimate of an outright defence | Team mix | With recorded bowler |
| --- | ---: | ---: |
| Brier score from 5,000 trials per decision | 0.102351 | 0.104333 |
| Brier score from summing model probabilities | 0.101706 | 0.104212 |

The Brier score averages `(estimated probability − outcome)²` across matches. Lower is better. An outright defence scores 1, a successful chase or regulation tie scores 0. The [55-match comparison](#testing-the-last-five-overs) below measures a different outcome at a fixed point in the chase.

**Try two decisions.** In the [2025 final](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473511&over=15#bowlerCheck), Punjab needed 72 off 30. JR Hazlewood had 35 legal balls in four qualifying matches. Using him for over 16 raised Bengaluru’s simulated win share from 93.30% to 93.74%. Punjab actually scored 17 without losing a wicket that over and Bengaluru won by six runs. [Against Rajasthan on 24 April](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?replay=1473479&over=17#bowlerCheck), adding B Kumar for over 18 lowered Bengaluru’s estimate from 78.66% to 77.82%. Bengaluru won that match too. Select **Simulate this choice** to compare other eligible bowlers at the same score.

**Which decisions count?** The [audit file](bowler-replay.csv) covers 223 active scores after overs 15–19 in the 55 standard chases with at least ten earlier 2025 matches. We identify the bowler from the first delivery of the next over, even if the over was shared or unfinished. The simulation uses only the score at the checkpoint, the target, the named choice and [records from earlier dates](#what-could-the-captain-know-on-match-day). It never uses the actual runs or wickets from that next over.

- At nine scores the actual bowler had yet to bowl in the chase (`unseen`). None failed the previous-over or four-over checks (`limit`).
- At 185 more scores the bowler lacked 24 legal balls or three matches defending for the same team in overs 16–20 (`sample`).
- Of 29 qualifying decisions, we use the first per match (`scored`). The other 14 (`later`) remain available for inspection. Each match contributes once, even when the chase lasts all 20 overs.

**How robust is the result?** Both versions use seed 2025 and the same draws. Only the next over changes, then the team mix resumes. An [independent calculation](../tests/test_defence_probability.py) sums the probabilities of all possible finishes under the same assumptions, removing trial noise. Omitting each match in turn from those averages, keeping the other estimates fixed, gives an extra 0.00143 to 0.00292 error with the bowler. These 15 matches favour frequently used bowlers with prior records. They cannot show whether a captain could have improved the outcome by switching bowlers.

**Reproduce it.** After [setting up the project](../README.md#run-the-streamlit-app), use Node.js 18 or newer and Python from the repository root.

```bash
python -m analytics.build_demo
node analytics/bowler_backtest.cjs
node --test tests/bowling.cjs
python -m unittest discover -s tests -p "test_bowler_replay.py"
python -m unittest discover -s tests -p "test_defence_probability.py"
```

The [verification command](../analytics/bowler_backtest.cjs) checks the saved rows against the browser calculation. The [delivery check](../tests/test_bowler_replay.py) reconstructs eligibility and results from the source data. After a deliberate change to the model or data, review the differences and use `node analytics/bowler_backtest.cjs --export` to regenerate the CSV.

## Testing the last five overs

[Inspect all 55 chases](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/#chaseCheck) or [read the per-match results](chase-replay.csv). The league-only simulator had the lowest average error. Much of its advantage came from one match.

| Estimate of reaching the target after 15 overs | Mean Brier score ↓ |
| --- | ---: |
| League deliveries only | 0.0789 |
| Team deliveries blended with the league | 0.0833 |
| Share of earlier standard chases won, ignoring the score | 0.2600 |

**What counted?** Of the 74 fixtures in 2025, three ended without a result, one had 14 overs per side and one had a revised target. The [recorded targets and methods](../data/README.md#2025-chase-targets) identify these exclusions. Of the 69 standard games, 11 lacked ten earlier matches and three more chases had finished by over 15. That left 55 active chases on 45 dates. Teams reached 26 targets. The regulation tie in match 1473469 counts as a miss because Rajasthan finished on 188 chasing 189. Super Overs are excluded.

**What did the simulator know?** Both versions started from the actual target, score and wickets after 90 legal balls. Each ran 5,000 trials with seed 2025 using only standard matches from earlier dates that season. Both matches of a doubleheader share the same history. Early finishes still contribute to later profiles. The team version uses the dashboard’s smoothing. The league version uses the same engine with team samples empty. The third estimate uses only the earlier success rate, including early finishes.

**How is error measured?** For each match, square the difference between the estimated chance (0 to 1) and the outcome (1 if the target was reached, otherwise 0). Average those errors with equal weight per match. Lower is better. The team version came closer in 26 matches, the league in 21, and eight were equal. A large miss can outweigh many small gains.

On **1 June**, Punjab needed 57 off 30 against Mumbai and finished on 207/5 chasing 204. The team model reached the target in 856 trials (17.12%) and the league model in 1,542 (30.84%). Leaving that match out of the average reduces the team-minus-league gap from **0.0044 to 0.0006**. This sensitivity check keeps all other estimates fixed, including later matches. One season provides limited evidence for choosing between models.

For the **3 June final**, the 68 earlier fixtures produced 290 successful team trials (5.80%) and 188 league trials (3.76%) from 119/4. The full-season example above also uses the final itself and the recorded deliveries from interrupted games, which explains the different numbers.

Run the [replay](../analytics/chase_backtest.py) with Python and Node.js 18 or newer. The [tests](../tests/test_chase_backtest.py) reconcile earlier runs, legal balls and wickets for each date and check every saved trial count. To refresh the browser and offline versions after a model or data change, run these commands from the repository root.

```bash
python -m analytics.chase_backtest --export
python -m analytics.build_demo
```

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
- Full-season records include shortened games. The **Earlier dates** option uses standard chases only. The simulation always allows 20 overs per side. Only the next-over picker for a replay checks recorded bowling limits. The simulator omits lineups, venue effects, free-hit state, rain adjustments and responses to the required rate. These frequencies have **no demonstrated predictive calibration**. They are separate from the held-out [model experiments](evaluation.md).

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
for (const start of [undefined, {runs: 119, wickets: 4, balls: 90}]) {
  for (const target of start ? [181, 191, 201] : [null, 181, 191, 201]) {
    const {firstWins, secondWins, ties, scores} = simulate(
      season, "Royal Challengers Bengaluru", "Punjab Kings", {seed: 2025, trials: 5000, target, start}
    );
    console.log({start, target, firstWins, secondWins, ties, scores});
  }
}'
```

The [accounting tests](../tests/test_team_profiles.py) reconcile the team and league event counts against the raw deliveries. The [simulator tests](../tests/simulator.cjs) cover phase boundaries, ties, extras, wickets, early finishes and matched draws. See the [source notes](../data/README.md) for match coverage.
