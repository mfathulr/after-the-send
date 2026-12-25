-- Phase 03: Arm-level experiment overview mart
-- Grain: one row = one treatment_arm (3 rows)
CREATE OR REPLACE TABLE marts.mart_experiment_overview AS
SELECT
    experiment_id,
    treatment_arm,
    is_treated,
    COUNT(*) AS assigned_customers,
    CAST(COUNT(*) AS DOUBLE) / SUM(COUNT(*)) OVER () AS allocation_share,
    SUM(visit) AS total_visits,
    AVG(CAST(visit AS DOUBLE)) AS visit_rate,
    SUM(conversion) AS total_conversions,
    AVG(CAST(conversion AS DOUBLE)) AS conversion_rate,
    SUM(spend) AS total_spend,
    AVG(spend) AS average_spend,
    SUM(spend) / NULLIF(SUM(conversion), 0) AS spend_per_converter
FROM intermediate.int_customer_experiment
GROUP BY experiment_id, treatment_arm, is_treated
ORDER BY
    CASE treatment_arm
        WHEN 'Mens E-Mail' THEN 1
        WHEN 'Womens E-Mail' THEN 2
        ELSE 3
    END;
