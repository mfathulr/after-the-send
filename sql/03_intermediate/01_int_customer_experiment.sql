-- Phase 03: Build experiment-ready customer table with standardized pre-treatment segments
-- Grain: one row = one randomized customer (64,000 rows)
CREATE OR REPLACE TABLE intermediate.int_customer_experiment AS
SELECT
    customer_id,
    'hillstrom_2008_email' AS experiment_id,
    treatment_arm,
    CASE
        WHEN treatment_arm = 'No E-Mail' THEN 0
        ELSE 1
    END AS is_treated,
    recency,
    CASE
        WHEN recency <= 3 THEN 'Recent (1-3m)'
        WHEN recency <= 6 THEN 'Warm (4-6m)'
        WHEN recency <= 9 THEN 'Cooling (7-9m)'
        ELSE 'Inactive (10-12m)'
    END AS recency_bucket,
    history,
    history_segment,
    CASE
        WHEN history < 100.0 THEN 'Low (<$100)'
        WHEN history < 350.0 THEN 'Medium ($100-$349)'
        ELSE 'High ($350+)'
    END AS history_tier,
    mens,
    womens,
    CASE
        WHEN mens = 1 AND womens = 1 THEN 'Both Mens & Womens'
        WHEN mens = 1 AND womens = 0 THEN 'Mens Only'
        WHEN mens = 0 AND womens = 1 THEN 'Womens Only'
        ELSE 'Neither'
    END AS prior_category_preference,
    newbie,
    CASE
        WHEN newbie = 1 THEN 'Newbie'
        ELSE 'Existing'
    END AS customer_tenure,
    channel,
    zip_code,
    visit,
    conversion,
    spend
FROM staging.stg_hillstrom_customers;
