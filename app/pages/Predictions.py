from pathlib import Path

import streamlit as st


st.title("Model experiments")
report = Path(__file__).resolve().parents[2] / "docs" / "evaluation.md"
st.markdown(report.read_text(encoding="utf-8"))
