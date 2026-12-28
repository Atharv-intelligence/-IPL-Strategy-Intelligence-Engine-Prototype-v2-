"""Run the same local, seeded scenarios as the browser edition."""

import streamlit as st

from analytics.build_demo import team_component


st.title("Team tactics and match simulator")
if hasattr(st, "iframe"):
    st.iframe(team_component())
else:  # Earlier Streamlit releases supported by requirements.txt
    from streamlit.components.v1 import html

    html(team_component(), height=980, scrolling=True)
