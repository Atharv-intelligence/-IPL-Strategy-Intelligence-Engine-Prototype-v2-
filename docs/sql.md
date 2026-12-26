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
