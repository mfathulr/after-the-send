-- Phase 03: SQL validation assertions (every check must report 0 violations)
SELECT
    'staging_row_count_64000' AS check_name,
    CASE WHEN COUNT(*) = 64000 THEN 0 ELSE ABS(COUNT(*) - 64000) END AS violation_count
FROM staging.stg_hillstrom_customers
UNION ALL
SELECT
    'intermediate_unique_customer_id',
    COUNT(*) - COUNT(DISTINCT customer_id)
FROM intermediate.int_customer_experiment
UNION ALL
SELECT
    'mart_overview_total_assigned_64000',
    CASE WHEN SUM(assigned_customers) = 64000 THEN 0 ELSE ABS(SUM(assigned_customers) - 64000) END
FROM marts.mart_experiment_overview
UNION ALL
SELECT
    'non_negative_spend',
    SUM(CASE WHEN spend < 0 THEN 1 ELSE 0 END)
FROM intermediate.int_customer_experiment
UNION ALL
SELECT
    'conversion_not_exceeding_visit',
    SUM(CASE WHEN conversion > visit THEN 1 ELSE 0 END)
FROM intermediate.int_customer_experiment
UNION ALL
SELECT
    'mart_treatment_effect_3_contrasts',
    CASE WHEN COUNT(*) = 3 THEN 0 ELSE ABS(COUNT(*) - 3) END
FROM marts.mart_treatment_effect;
