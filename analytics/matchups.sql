-- Match the explorer's filters before counting distinct matches.
WITH regulation AS (
    SELECT match_id, batsman, bowler, batsman_runs,
           CASE WHEN "over" <= 6 THEN 'Powerplay'
                WHEN "over" <= 15 THEN 'Middle'
                ELSE 'Death' END AS phase,
           -- A no-ball counts as a ball faced. A wide can still yield a stumping.
           CASE WHEN wide_runs = 0 THEN 1 ELSE 0 END AS faced,
           CASE WHEN player_dismissed = batsman AND dismissal_kind IN (
               'bowled', 'caught', 'caught and bowled', 'lbw', 'stumped', 'hit wicket'
           ) THEN 1 ELSE 0 END AS bowler_wicket
    FROM deliveries
    WHERE is_super_over = 0
      AND (:batter IS NULL OR batsman = :batter)
      AND (:inning IS NULL OR inning = :inning)
),
pairs AS (
    SELECT batsman, bowler,
           COUNT(DISTINCT match_id) AS matches,
           SUM(batsman_runs) AS runs_scored,
           SUM(faced) AS balls_faced,
           SUM(bowler_wicket) AS dismissals
    FROM regulation
    WHERE :phase = 'All' OR phase = :phase
    GROUP BY batsman, bowler
),
rates AS (
    SELECT *,
           100.0 * runs_scored / NULLIF(balls_faced, 0) AS strike_rate,
           100.0 * SUM(runs_scored) OVER batter_window
               / NULLIF(SUM(balls_faced) OVER batter_window, 0) AS reference_rate
    FROM pairs
    WINDOW batter_window AS (PARTITION BY batsman)
)
-- Keep every bowler in the reference, including those below the display cutoff.
SELECT * FROM rates
WHERE balls_faced >= :min_balls
ORDER BY batsman, balls_faced DESC, bowler;
