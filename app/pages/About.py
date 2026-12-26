import streamlit as st

st.title("How to read the matchups")

st.markdown("""
Each row covers one batter and bowler in the selected phase of regulation innings.
The fixed windows are **Powerplay** (overs 1–6), **Middle** (7–15) and
**Death** (16–20). They do not adjust for rain-shortened games.

**Strike rate** is runs off the bat per 100 balls faced. Wides are excluded.
**Dismissals** count only wickets credited to the bowler against this striker.
The reference rate combines the batter's runs and balls against all bowlers
in the phase, including those below the display threshold.

**Match filters** apply to both the comparison and its reference rate. Pick one or
more seasons or venues, or leave them empty to include all. Batting first means
innings 1 and chasing means innings 2. Venue names follow the original scorecards,
so renamed grounds may appear under multiple labels. Expand the match log to
inspect each selected bowler's contribution to the totals.

**Available bowlers** are your choices. Leaving this field empty shows every
qualifying bowler. The shortlist shows the lowest batting strike rate and the
most dismissals per 100 balls faced. A stumping off a wide can count, so the
dismissal rate is a historical ratio and cannot be read as a probability.

**Sensitivity** checks the two displayed scoring rates by removing one match
at a time from both records. The ball minimum selects the original pair only.
The check shows whether one match changes the order or creates a tie.

The labels describe the batter's record. **Dangerous** means a strike rate below
100 and at least one dismissal. **Favorable** means a strike rate above 140 with
no dismissal. All other eligible pairs are **Balanced**.

The minimum sample filters the display. Opponent selection,
venue, season, game situation and player form may all affect these figures.
""")
