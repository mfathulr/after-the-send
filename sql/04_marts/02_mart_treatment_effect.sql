-- Phase 03: Treatment effect comparison mart (ITT point estimates)
-- Grain: one row = one planned contrast (3 rows)
CREATE OR REPLACE TABLE marts.mart_treatment_effect AS
WITH contrasts AS (
    SELECT 'mens_vs_control' AS contrast_id, 'Mens E-Mail' AS treatment_arm, 'No E-Mail' AS control_arm, 'primary' AS contrast_tier
    UNION ALL
    SELECT 'womens_vs_control', 'Womens E-Mail', 'No E-Mail', 'primary'
    UNION ALL
    SELECT 'mens_vs_womens', 'Mens E-Mail', 'Womens E-Mail', 'secondary'
)
SELECT
    c.contrast_id,
    c.contrast_tier,
    c.treatment_arm,
    c.control_arm,
    t.assigned_customers AS treatment_n,
    ctrl.assigned_customers AS control_n,
    t.visit_rate AS treatment_visit_rate,
    ctrl.visit_rate AS control_visit_rate,
    t.visit_rate - ctrl.visit_rate AS visit_absolute_lift,
    (t.visit_rate - ctrl.visit_rate) / NULLIF(ctrl.visit_rate, 0) AS visit_relative_lift,
    t.conversion_rate AS treatment_conversion_rate,
    ctrl.conversion_rate AS control_conversion_rate,
    t.conversion_rate - ctrl.conversion_rate AS conversion_absolute_lift,
    (t.conversion_rate - ctrl.conversion_rate) / NULLIF(ctrl.conversion_rate, 0) AS conversion_relative_lift,
    t.average_spend AS treatment_average_spend,
    ctrl.average_spend AS control_average_spend,
    t.average_spend - ctrl.average_spend AS spend_absolute_lift,
    (t.average_spend - ctrl.average_spend) / NULLIF(ctrl.average_spend, 0) AS spend_relative_lift
FROM contrasts c
JOIN marts.mart_experiment_overview t
    ON c.treatment_arm = t.treatment_arm
JOIN marts.mart_experiment_overview ctrl
    ON c.control_arm = ctrl.treatment_arm
ORDER BY
    CASE c.contrast_id
        WHEN 'mens_vs_control' THEN 1
        WHEN 'womens_vs_control' THEN 2
        ELSE 3
    END;
