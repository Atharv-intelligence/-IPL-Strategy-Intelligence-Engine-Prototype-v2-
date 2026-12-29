# IPL data through the 2025 final

The original [delivery CSV](raw/deliveries%20%282%29.csv) covers 636 matches from 2008 through 2017. The first 636 rows of the [match index](raw/match_index.csv) come from the original `matches (1).csv`. Match IDs 1–636 are local to that dataset.

The [2018–2025 extension](raw/deliveries_2018_2025.csv.gz) and its fixture index entries contain data from [Cricsheet](https://cricsheet.org/downloads/) under the [Open Data Commons Attribution License 1.0](https://opendatacommons.org/licenses/by/1-0/). The [importer](../analytics/import_cricsheet.py) converts the IPL JSON records to the original CSV columns and keeps Cricsheet match IDs. The browser and Streamlit use these records offline.

| Season | Matches with deliveries | Delivery records |
| --- | ---: | ---: |
| 2018 | 60 | 14,286 |
| 2019 | 60 | 14,312 |
| 2020 | 60 | 14,559 |
| 2021 | 60 | 14,425 |
| 2022 | 74 | 17,912 |
| 2023 | 74 | 17,863 |
| 2024 | 71 | 17,103 |
| 2025 | 74 | 17,285 |
| Total added | 533 | 127,745 |

A fixture counts when the archive supplies deliveries. Interrupted and no-result matches contribute the balls recorded, including the interrupted Punjab–Delhi game on 8 May 2025. Fixtures abandoned without a ball contribute nothing. The last match is the [3 June 2025 final](https://www.iplt20.com/matches/9d39ed1b-0cee-4eff-a018-e6f7e1e59a17/royal-challengers-bengaluru-vs-punjab-kings), Cricsheet ID 1473511. The snapshot stops there even when the upstream ZIP includes newer matches.

- Season is the start date’s calendar year, so the source label `2020/21` appears as 2020. Team and venue names follow the scorecards and can vary across years.
- Cricsheet IDs 21d4e29b and 12314277 link two spelling variants each. The extension displays `Navdeep Saini` for `NA Saini` and `Arshad Khan` for `Arshad Khan (2)`. The original CSV remains unchanged.
- Innings, overs and delivery positions start at one. Wides and no-balls occupy delivery positions. All 90 Super Over deliveries in the extension are flagged and excluded from regulation statistics, including both tiebreak rounds of the double Super Over.
- The current model experiment trains through 2024 and tests on 2025. The original 2017 holdout remains available with `--season 2017`.

## 2025 chase targets

The [chase file](raw/chase_targets_2025.csv) has one row for each of the 74 matches in the 2025 snapshot, sorted by Cricsheet match ID. The importer reads the second innings’ recorded target runs and overs, plus the method and result from `info.outcome`. The [Cricsheet](https://cricsheet.org/downloads/) data is available under [ODC-By 1.0](https://opendatacommons.org/licenses/by/1-0/).

- `first` and `second` identify the winning side by batting order. Match 1473469 stays a `tie` after regulation, regardless of its Super Over.
- Three games ended with `no result`. Match 1473481 retains its recorded target. The two without a second innings have blank target fields.
- Match 1473471 had a 14-over target. Match 1473493 had a revised target of 147 in 19 overs under `D/L`. The method field stays blank where Cricsheet supplied none.

## Rebuild from Cricsheet

Use the project Python environment and run these commands from the repository root. Use a separate working copy if you want to compare a revised upstream snapshot.

```bash
curl -fL https://cricsheet.org/downloads/ipl_json.zip -o ipl_json.zip
python -m analytics.import_cricsheet ipl_json.zip
python -m analytics.chase_backtest --export
python -m analytics.build_demo
python -m unittest discover -s tests -v
```

The chase backtest needs Node.js 18 or newer to run the same simulator as the browser. The importer checks season counts and fixture IDs before writing the extension, combined index and 2025 chase file. It skips dates outside 2018–2025. The live archive can change. The included extract fixes the inputs used in the published demo. The source ZIP for this build had SHA-256 `46ff2f5e41147510a55502e52ea8761b216a319974cad907d6ff2d8c2d4be495`.
