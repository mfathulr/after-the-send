-- Phase 03: Segment-level treatment effect mart (vs No E-Mail control)
-- Grain: one row = one (segment_dimension, segment_value, treatment_arm)
CREATE OR REPLACE TABLE marts.mart_segment_effect AS
WITH unpivoted_segments AS (
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'recency_bucket' AS segment_dimension, recency_bucket AS segment_value
    FROM intermediate.int_customer_experiment
    UNION ALL
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'history_tier', history_tier
    FROM intermediate.int_customer_experiment
    UNION ALL
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'customer_tenure', customer_tenure
    FROM intermediate.int_customer_experiment
    UNION ALL
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'prior_category_preference', prior_category_preference
    FROM intermediate.int_customer_experiment
    UNION ALL
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'channel', channel
    FROM intermediate.int_customer_experiment
    UNION ALL
    SELECT customer_id, treatment_arm, visit, conversion, spend, 'zip_code', zip_code
    FROM intermediate.int_customer_experiment
),
arm_segment_stats AS (
    SELECT
        segment_dimension,
        segment_value,
        treatment_arm,
        COUNT(*) AS assigned_customers,
        AVG(CAST(visit AS DOUBLE)) AS visit_rate,
        AVG(CAST(conversion AS DOUBLE)) AS conversion_rate,
        AVG(spend) AS average_spend
    FROM unpivoted_segments
    GROUP BY segment_dimension, segment_value, treatment_arm
),
control_stats AS (
    SELECT
        segment_dimension,
        segment_value,
        assigned_customers AS control_n,
        visit_rate AS control_visit_rate,
        conversion_rate AS control_conversion_rate,
        average_spend AS control_average_spend
    FROM arm_segment_stats
    WHERE treatment_arm = 'No E-Mail'
)
SELECT
    t.segment_dimension,
    t.segment_value,
    t.treatment_arm,
    t.assigned_customers AS treatment_n,
    c.control_n,
    t.visit_rate AS treatment_visit_rate,
    c.control_visit_rate,
    t.visit_rate - c.control_visit_rate AS visit_absolute_lift,
    t.conversion_rate AS treatment_conversion_rate,
    c.control_conversion_rate,
    t.conversion_rate - c.control_conversion_rate AS conversion_absolute_lift,
    t.average_spend AS treatment_average_spend,
    c.control_average_spend,
    t.average_spend - c.control_average_spend AS spend_absolute_lift,
    (t.average_spend - c.control_average_spend) / NULLIF(c.control_average_spend, 0) AS spend_relative_lift
FROM arm_segment_stats t
JOIN control_stats c
    ON t.segment_dimension = c.segment_dimension
   AND t.segment_value = c.segment_value
WHERE t.treatment_arm <> 'No E-Mail'
ORDER BY t.segment_dimension, t.segment_value, t.treatment_arm;
