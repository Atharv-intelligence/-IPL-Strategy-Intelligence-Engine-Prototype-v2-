-- Audit the next-over picker directly from the 2025 CSVs. A match's score
-- and workloads stop at the selected over. Player samples span the season.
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
samples AS (
    SELECT bowling_team AS defending, bowler, COUNT(DISTINCT match_id) AS matches,
           SUM(legal) AS balls, SUM(charged) AS charged_runs, SUM(credit) AS credited_wickets,
           COUNT(*) AS deliveries, SUM(total_runs) AS team_runs, SUM(team_wicket) AS team_wickets
    FROM regulation
    WHERE n BETWEEN 16 AND 20
    GROUP BY bowling_team, bowler
    HAVING SUM(legal) >= 24 AND COUNT(DISTINCT match_id) >= 3
),
standard AS (
    -- Doubleheaders share the same count of matches on strictly earlier dates.
    SELECT match_id, target_runs AS target, RANK() OVER (ORDER BY date) - 1 AS prior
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
    SELECT match_id, defending, after_over, target, runs, wickets
    FROM scores JOIN standard USING (match_id)
    WHERE prior >= 10 AND after_over BETWEEN 15 AND 19
      AND completed = 6 * after_over AND runs < target AND wickets < 10
),
workload AS (
    -- Count an over once per participant, including a split over. A later
    -- appearance cannot establish that a bowler was in the attack earlier.
    SELECT a.match_id, a.after_over, r.bowler, COUNT(DISTINCT r.n) AS used,
           MAX(r.n = a.after_over) AS previous
    FROM active a JOIN regulation r ON r.match_id = a.match_id AND r.n <= a.after_over
    GROUP BY a.match_id, a.after_over, r.bowler
)
SELECT match_id, after_over, defending, target, runs, wickets, bowler,
       matches, balls, charged_runs, credited_wickets, deliveries, team_runs, team_wickets,
       -- The bowling side has half of the model weight. Its reference adds
       -- the equivalent of 60 events to the individual delivery sample.
       CASE WHEN used < 4 AND NOT previous
            THEN 0.5 * deliveries / (deliveries + 60) END AS direct_weight,
       COALESCE(used, 0) AS used, COALESCE(previous, 0) AS previous,
       CASE WHEN used IS NULL THEN 'unseen'
            WHEN previous AND used >= 4 THEN 'both'
            WHEN previous THEN 'previous'
            WHEN used >= 4 THEN 'quota'
            ELSE 'available' END AS status
FROM active JOIN samples USING (defending)
LEFT JOIN workload USING (match_id, after_over, bowler)
ORDER BY match_id, after_over, balls DESC, bowler;
