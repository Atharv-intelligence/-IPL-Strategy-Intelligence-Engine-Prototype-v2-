# Check a bowling decision in SQLite

Does Jadeja still slow Kohli down when Kohli is chasing? Run the
[query](../analytics/matchups.sql) from the repository root with Python 3.11.
The [runner](../analytics/sqlite_check.py) uses only the standard library.
It reads the original 2008–2017 CSV and the compressed 2018–2025 CSV into
memory and leaves local databases untouched.

```bash
python -m analytics.sqlite_check
python -m analytics.sqlite_check --inning 2 --min-balls 38
```

The first command lists every bowler V Kohli faced for at least 24 balls
in overs 7–15. The second narrows that to chases and the two largest samples.

| Chasing in overs 7–15 | Matches | Runs off the bat | Balls faced | Dismissals | Batting SR |
| --- | ---: | ---: | ---: | ---: | ---: |
| A Mishra | 9 | 78 | 58 | 2 | 134.48 |
| RA Jadeja | 4 | 37 | 38 | 1 | 97.37 |

Kohli scored more slowly against Jadeja in chases. Jadeja bowled to him in just
four of these matches. With only three dismissals across the two bowlers,
the sample gives little reason to prefer either for taking wickets.

## Read the query

1. `regulation` excludes Super Overs, assigns phases and counts only bowler-credited
   dismissals of the striker. A wide can produce a stumping without adding a ball
   faced. A no-ball counts as a ball faced.
2. `pairs` counts distinct matches after filtering. In the all-overs view, a match
   spanning several phases still counts once for the same pair.
3. `rates` pools all runs and balls for each batter with a window function before
   applying the cutoff. Kohli’s chase reference is **100 × 1,871 ÷ 1,475 = 126.85**.
   Raising the cutoff to 58 hides Jadeja and leaves this reference unchanged.

Try `--batter "SR Watson"` or change `--phase` to `All`, `Powerplay`, `Middle`
or `Death`. Use `--inning 1` for batting first and omit the flag for both.
The query covers all seasons and venues. Clear those filters in the explorer
when comparing results.

## Reconcile with the app

After installing the [app requirements](../README.md#run-the-streamlit-app), run
`python -m unittest discover -s tests -p "test_sqlite_check.py" -v`. The
[tests](../tests/test_sqlite_check.py) compare every batter–bowler pair with
the app’s Python calculations across four phase settings and three innings
settings, including pairs with zero balls faced. Both implementations use
the same raw records, so agreement checks the calculations only.

## Check the next bowler

[Give Yash Dayal the 19th over](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473479&after=18&bowler=Yash+Dayal#simulator) and open **How this over is modelled**. Rajasthan need 18 off 12. Why does the simulator show 67 runs and four wickets when Dayal conceded 64 and took three?

Rebuild the selection from the raw 2025 deliveries, match dates and chase targets. The [runner](../analytics/bowling_check.py) uses only the Python standard library, executes [one SQLite query](../analytics/bowling_options.sql) in memory and filters its output to your chosen score.

```bash
python -m analytics.bowling_check --match 1473479 --after 18
python -m analytics.bowling_check --match 1473479 --after 19
python -m analytics.bowling_check --match 1473511 --after 15 --earlier
```

| After 18 overs | Used | Status | Legal / all deliveries | Bowler runs / wickets | Team runs / wickets | Direct weight if selected |
| --- | ---: | --- | ---: | ---: | ---: | ---: |
| B Kumar | 4/4 | Both limits | 48 / 49 | 104 / 3 | 104 / 3 | — |
| JR Hazlewood | 3/4 | Available | 47 / 49 | 89 / 5 | 90 / 5 | 22.5% |
| Yash Dayal | 2/4 | Available | 35 / 37 | 64 / 3 | 67 / 4 | 19.1% |

**Two time windows matter.** The score and overs used stop at the selected over. Kumar bowled the 18th and has used all four. After the 19th, Hazlewood has also finished his fourth, leaving Dayal as the only qualifying choice. The other columns use the full season, including later deliveries, for overs 16–20 while defending. This is a retrospective comparison.

**Reconcile Dayal’s figures.** One bye and a run-out in over 20 of match 1473479, plus two leg-byes in over 18 of match 1473511, account for the difference. A five-wide delivery and a no-ball each consume zero legal balls. His sample has 37 deliveries and 35 legal balls. The [simulator](simulator.js) gives the batting side half the weight. It blends Dayal’s 37 deliveries with 60 team events for the other half. His direct weight is **0.5 × 37 / 97 = 19.1%** of the delivery distribution. He also contributes to the team record. [See the simulated win shares](team-analysis.md#who-can-bowl-the-19th).

**Recreate the decision before the final.** Add `--earlier` to restrict the sample to standard chases on dates before the selected fixture. In the [2025 final after 15 overs](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?fixture=1473511&after=15&history=earlier&bowler=JR+Hazlewood&compareBowler=Yash+Dayal#simulator), Hazlewood has 35 legal balls from 36 deliveries in four earlier matches. Dayal has 29 from 31 in four matches. Their direct weights are 18.8% and 17.0%. The [simulation comparison](team-analysis.md#what-could-the-captain-know-on-match-day) shows why the dates matter.

**Audit all the choices.** Bind `:earlier` to 1 for earlier dates or 0 for the full season when running the SQL directly. Both games of a doubleheader share the same earlier dates. The query builds cumulative scores, counts distinct overs per bowler and checks who bowled the previous over. It keeps players with at least 24 legal balls in three or more matches. The picker sets aside players yet to bowl because their participation is uncertain. With earlier dates, 145 scores have no qualifying sample and another 28 have no available player. The query keeps those scores so the team-only fallback can be checked.

Run `python -m unittest discover -s tests -p "test_bowling_check.py" -v`. The [tests](../tests/test_bowling_check.py) reconcile 603 options across 223 scores with the bundled browser data. Of these options, 318 are available, 73 have yet to bowl and 212 fail at least one bowling limit. These checks verify the simulation inputs. They do not establish how a different bowler would have performed.
