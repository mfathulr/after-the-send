-- Phase 03: Scenario-based economic impact mart (explicit assumptions)
-- Grain: one row = one (scenario_name, contrast_id)
CREATE OR REPLACE TABLE marts.mart_economic_impact AS
WITH scenarios AS (
    SELECT 'conservative' AS scenario_name, 100000 AS target_audience, 0.02 AS email_cost_per_customer, 0.25 AS contribution_margin
    UNION ALL
    SELECT 'base_case', 100000, 0.01, 0.35
    UNION ALL
    SELECT 'optimistic', 100000, 0.005, 0.45
)
SELECT
    s.scenario_name,
    TRUE AS is_assumption_driven,
    te.contrast_id,
    te.treatment_arm,
    te.control_arm,
    s.target_audience,
    s.email_cost_per_customer,
    s.contribution_margin,
    te.spend_absolute_lift AS spend_ate,
    s.target_audience * s.email_cost_per_customer AS campaign_cost,
    s.target_audience * te.spend_absolute_lift AS incremental_revenue,
    (s.target_audience * te.spend_absolute_lift) * s.contribution_margin AS incremental_contribution,
    ((s.target_audience * te.spend_absolute_lift) * s.contribution_margin)
        - (s.target_audience * s.email_cost_per_customer) AS incremental_profit,
    (
        ((s.target_audience * te.spend_absolute_lift) * s.contribution_margin)
        - (s.target_audience * s.email_cost_per_customer)
    ) / NULLIF(s.target_audience * s.email_cost_per_customer, 0) AS incremental_roi
FROM scenarios s
CROSS JOIN marts.mart_treatment_effect te
WHERE te.contrast_tier = 'primary'
ORDER BY
    CASE s.scenario_name
        WHEN 'conservative' THEN 1
        WHEN 'base_case' THEN 2
        ELSE 3
    END,
    te.contrast_id;
