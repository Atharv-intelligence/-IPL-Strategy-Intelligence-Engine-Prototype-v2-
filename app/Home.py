import sys
from pathlib import Path

import streamlit as st

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

st.set_page_config(
    page_title="IPL Strategy · Matchup explorer",
    page_icon="🏏",
    layout="wide"
)

page = st.navigation([
    st.Page("pages/Recommendations.py", title="Matchup explorer", default=True),
    st.Page("pages/Teams.py", title="Team tactics and simulator"),
    st.Page("pages/Analytics.py", title="League leaders"),
    st.Page("pages/Predictions.py", title="Model experiments"),
    st.Page("pages/About.py", title="Methodology"),
])
page.run()
