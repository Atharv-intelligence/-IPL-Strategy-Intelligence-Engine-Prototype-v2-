# IPL Strategy Intelligence Engine — Prototype V2

A Python and Streamlit prototype for exploring IPL ball-by-ball data through analytics, historical batter–bowler matchups, and offline model experiments.

> **Project status:** work in progress. This repository is a learning/prototype project; its recommendation rules and model scripts should not be treated as live-match decision systems.

## What is included

- Streamlit pages for top run scorers, wicket takers, strike rates, economy figures, and matchup tables
- Feature engineering for match phase and wicket flags
- Historical batter–bowler matchup summaries, classified with rule-based labels
- Offline Random Forest scripts for per-delivery run and wicket experiments
- SQLite setup script for loading the delivery data into a local database

## Repository structure

```text
analytics/               Data loading, features, analytics, and matchup logic
app/                     Streamlit home page and application pages
data/raw/                IPL delivery-level source data
database/                SQLite setup and query helpers
models/                  Offline training/evaluation scripts
recommendation_engine/   Recommendation module
visualizations/          Chart helper module
```

## Run locally

1. Create and activate a virtual environment.
2. Install the dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Start the app from the repository root:

   ```bash
   streamlit run app/Home.py
   ```

The application reads `data/raw/deliveries (2).csv`; keep that file in place.

## How deliveries are counted

The matchup tables and leaderboards exclude Super Overs. A wide does not count
as a ball faced. A no-ball counts for batting strike rate, but neither a wide
nor a no-ball counts as a legal ball for bowling economy. Economy charges the
bowler for runs off the bat, wides and no-ball extras, excluding byes and leg byes.

Dismissals count only when the striker is out caught, caught and bowled, bowled,
lbw, stumped or hit wicket. A run-out earns no bowler credit. A stumping off a
wide can count even when the pair has no balls faced. In that case the batting
strike rate is undefined, and the pair is excluded from rate-based rankings.

Run the regression tests from the repository root with `python -m unittest discover -s tests -v`.

## Notes on the modelling scripts

The scripts in `models/` train and evaluate models when they are run. They are not wired to an interactive prediction form in the Streamlit interface, and this repository does not currently publish validated production metrics.

## Technologies

Python, pandas, NumPy, scikit-learn, Streamlit, Plotly, Matplotlib, SQLite, and joblib.

## Next improvements

- Remove generated local environment files from version control
- Add tests and documented, reproducible model evaluation
- Resolve module import paths and connect model outputs to the interface
- Document the dataset version, assumptions, and limitations
