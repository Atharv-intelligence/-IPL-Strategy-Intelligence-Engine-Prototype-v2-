import streamlit as st

st.title("Model experiments")

st.markdown("""

Two offline Random Forest experiments use the over, innings phase, batter and
bowler to estimate outcomes for a delivery.

- `python -m models.run_prediction` estimates batter runs and prints mean absolute error.
- `python -m models.wicket_prediction` classifies whether a dismissal was recorded
  and prints accuracy. This target includes run-outs.

Run these commands from the project root. Both scripts randomly split deliveries,
so the same match can appear in training and testing. The explorer uses historical
records. It does not use model predictions or estimate a win probability.
""")
