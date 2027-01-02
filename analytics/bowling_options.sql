-- Audit the next-over picker directly from the 2025 CSVs. A match's score
-- and workloads stop at the selected over. Bind :earlier to 1 for samples
-- from earlier standard chases, or 0 for the full season.
WITH regulation AS (
    SELECT match_id, bowling_team, bowler, "over" AS n, total_runs,
           batsman_runs + wide_runs + noball_runs AS charged,
           (wide_runs = 0 AND noball_runs = 0) AS legal,
           (player_dismissed <> '' AND dismissal_kind NOT IN
               ('retired hurt', 'retired not out')) AS team_wicket,
           (player_dismissed = batsman AND dismissal_kind IN
               ('bowled', 'caught', 'caught and bowled', 'lbw', 'stumped', 'hit wicket')) AS credit
    FROM deliveries
    WHERE inning = 2 AND is_super_over = 0
),
standard AS (
    -- Doubleheaders share the same count of matches on strictly earlier dates.
    SELECT match_id, date, target_runs AS target, RANK() OVER (ORDER BY date) - 1 AS prior
    FROM fixtures
    WHERE target_overs = 20 AND method = '' AND result IN ('first', 'second', 'tie')
),
scores AS (
    SELECT match_id, bowling_team AS defending, n AS after_over,
           SUM(SUM(total_runs)) OVER chase AS runs,
           SUM(SUM(team_wicket)) OVER chase AS wickets,
           SUM(SUM(legal)) OVER chase AS completed
    FROM regulation
    GROUP BY match_id, bowling_team, n
    WINDOW chase AS (PARTITION BY match_id ORDER BY n ROWS UNBOUNDED PRECEDING)
),
active AS (
    SELECT match_id, date, prior, defending, after_over, target, runs, wickets
    FROM scores JOIN standard USING (match_id)
    WHERE prior >= 10 AND after_over BETWEEN 15 AND 19
      AND completed = 6 * after_over AND runs < target AND wickets < 10
),
samples AS (
    -- Calculate once per fixture. The left join retains shortened games for
    -- full-season samples, but only standard games have an earlier date here.
    SELECT a.match_id, r.bowler, COUNT(DISTINCT r.match_id) AS matches,
           SUM(legal) AS balls, SUM(charged) AS charged_runs, SUM(credit) AS credited_wickets,
           COUNT(*) AS deliveries, SUM(total_runs) AS team_runs, SUM(team_wicket) AS team_wickets
    FROM (SELECT DISTINCT match_id, date, defending FROM active) a
    JOIN regulation r ON r.bowling_team = a.defending
    LEFT JOIN standard s ON s.match_id = r.match_id
    WHERE r.n BETWEEN 16 AND 20 AND (NOT :earlier OR s.date < a.date)
    GROUP BY a.match_id, r.bowler
    HAVING SUM(legal) >= 24 AND COUNT(DISTINCT r.match_id) >= 3
),
workload AS (
    -- Count an over once per participant, including a split over. A later
    -- appearance cannot establish that a bowler was in the attack earlier.
    SELECT a.match_id, a.after_over, r.bowler, COUNT(DISTINCT r.n) AS used,
           MAX(r.n = a.after_over) AS previous
    FROM active a JOIN regulation r ON r.match_id = a.match_id AND r.n <= a.after_over
    GROUP BY a.match_id, a.after_over, r.bowler
)
SELECT match_id, date, prior, after_over, defending, target, runs, wickets, bowler,
       matches, balls, charged_runs, credited_wickets, deliveries, team_runs, team_wickets,
       -- The bowling side has half of the model weight. Its reference adds
       -- the equivalent of 60 events to the individual delivery sample.
       CASE WHEN used < 4 AND NOT previous
            THEN 0.5 * deliveries / (deliveries + 60) END AS direct_weight,
       COALESCE(used, 0) AS used, COALESCE(previous, 0) AS previous,
       CASE WHEN bowler IS NULL THEN 'no sample'
            WHEN used IS NULL THEN 'unseen'
            WHEN previous AND used >= 4 THEN 'both'
            WHEN previous THEN 'previous'
            WHEN used >= 4 THEN 'quota'
            ELSE 'available' END AS status
-- Keep the active score even if nobody has enough history to qualify.
FROM active LEFT JOIN samples USING (match_id)
LEFT JOIN workload USING (match_id, after_over, bowler)
ORDER BY match_id, after_over, balls DESC, bowler;
