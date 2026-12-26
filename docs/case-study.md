# Would one match change your bowling choice?

**Review Ravindra Jadeja’s spells first if the aim is to slow Virat Kohli in overs 7–15.** Kohli scored 39.37 fewer runs per 100 balls against Jadeja than against Amit Mishra. Removing any one of their 21 matches preserves that order.

[Open the Kohli comparison](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/) · [See the Watson reversal](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?example=watson#omission)

## Why these two bowlers?

They had the largest middle-over samples against Kohli in 636 IPL matches from 2008–2017. I chose them by balls faced before comparing scoring rates.

| Kohli faced | Runs | Balls | Matches | Strike rate | Dismissals |
| --- | ---: | ---: | ---: | ---: | ---: |
| RA Jadeja | 74 | 73 | 10 | 101.37 | 2 |
| A Mishra | 114 | 81 | 11 | 140.74 | 1 |

Kohli scored more slowly against Jadeja both batting first and chasing. Removing one match at a time put the gap between **30.57 and 48.63** runs per 100 balls. Three dismissals between them provide little evidence for choosing a wicket-taker.

## A decision that flips

Against Shane Watson, Mishra had the lower scoring rate in the full sample. Watson hit 17 off seven against Jadeja in match 410. Leave out that game and the order flips.

| Watson’s strike rate | vs Mishra | vs Jadeja | Lower rate |
| --- | ---: | ---: | --- |
| All 14 matches | 110.87 | 129.55 | Mishra |
| Without match 410 | 110.87 | 108.11 | Jadeja |

I'd review that spell before choosing between them. The omission check measures dependence on individual games. It cannot account for differences in field settings, required run rate or player form, and the ranges are not confidence intervals.

## Verify the result

[Python scoring](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/recommendation_engine/recommendations.py) · [SQL query](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/analytics/matchups.sql) · [Raw delivery checks](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/tests/test_case_study.py) · [Model evaluation](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/docs/evaluation.md)

Run `python -m unittest discover -s tests -p "test_case_study.py" -v` from the repository root. This check reads the bundled CSV with Python’s standard library. It excludes Super Overs and wides from balls faced, includes no-balls and rounds only after computing the gaps.
