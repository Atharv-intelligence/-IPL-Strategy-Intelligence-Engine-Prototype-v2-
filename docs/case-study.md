# Would one match change your bowling choice?

**Review Ravindra Jadeja’s spells first if the aim is to slow Virat Kohli in overs 7–15.** Kohli scored 32.08 fewer runs per 100 balls against Jadeja than against Amit Mishra. Removing any one of their 34 matches preserves that order.

[Open the Kohli comparison](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/) · [See the Watson reversal](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?example=watson#omission)

## Why these two bowlers?

In the 1,169 IPL matches covered from 2008 through 2025, Kohli faced 3,233 balls in the middle overs and scored 4,037 runs (strike rate 124.87). I chose the two bowlers he faced most often in that phase before comparing scoring rates.

| Kohli faced | Runs | Balls | Matches | Strike rate | Dismissals |
| --- | ---: | ---: | ---: | ---: | ---: |
| RA Jadeja | 140 | 134 | 19 | 104.48 | 3 |
| A Mishra | 127 | 93 | 15 | 136.56 | 3 |

Kohli scored more slowly against Jadeja both batting first and chasing. Removing one match at a time put the gap between **24.09 and 39.71** runs per 100 balls. Both bowlers dismissed him three times. With so few wickets, I would be cautious about inferring who was more likely to dismiss him.

## A decision that flips

Shane Watson scored more slowly against Mishra in the full sample. Two individual matches can reverse that result. Watson took 17 off seven against Jadeja in match 410 and 19 off 11 in match 533. Leave out either game and Jadeja has the lower rate.

| Watson’s strike rate | vs Mishra | vs Jadeja | Lower rate |
| --- | ---: | ---: | --- |
| All 18 matches | 117.91 | 129.55 | Mishra |
| [Without match 410](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?example=watson#omission) | 117.91 | 108.11 | Jadeja |
| [Without match 533](https://atharv-intelligence.github.io/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/?batter=SR+Watson&phase=Middle&innings=both&minimum=24&available=A+Mishra&available=RA+Jadeja&a=A+Mishra&b=RA+Jadeja&omit=533#omission) | 117.91 | 115.15 | Jadeja |

I'd review those two spells before choosing between them. The omission check measures dependence on individual games. It cannot account for differences in field settings, required run rate or player form, and the ranges are not confidence intervals.

## Verify the result

[Python scoring](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/recommendation_engine/recommendations.py) · [SQL query](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/analytics/matchups.sql) · [Raw delivery checks](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/tests/test_case_study.py) · [Model evaluation](https://github.com/Atharv-intelligence/-IPL-Strategy-Intelligence-Engine-Prototype-v2-/blob/main/docs/evaluation.md)

Run `python -m unittest discover -s tests -p "test_case_study.py" -v` from the repository root. This check reads both delivery files with Python’s standard library. It excludes Super Overs and wides from balls faced, includes no-balls and rounds only after computing the gaps.

The 2018–2025 records come from [Cricsheet](https://cricsheet.org/downloads/), available under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/).
