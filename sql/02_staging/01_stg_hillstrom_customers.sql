-- Phase 03: Clean types and assign deterministic surrogate customer_id
-- Grain: one row = one randomized customer (64,000 rows)
CREATE OR REPLACE TABLE staging.stg_hillstrom_customers AS
SELECT
    CAST(ROW_NUMBER() OVER () AS BIGINT) AS customer_id,
    CAST(recency AS INTEGER) AS recency,
    TRIM(CAST(history_segment AS VARCHAR)) AS history_segment,
    CAST(history AS DOUBLE) AS history,
    CAST(mens AS INTEGER) AS mens,
    CAST(womens AS INTEGER) AS womens,
    TRIM(CAST(zip_code AS VARCHAR)) AS zip_code_raw,
    CASE
        WHEN TRIM(CAST(zip_code AS VARCHAR)) = 'Surburban' THEN 'Suburban'
        ELSE TRIM(CAST(zip_code AS VARCHAR))
    END AS zip_code,
    CAST(newbie AS INTEGER) AS newbie,
    TRIM(CAST(channel AS VARCHAR)) AS channel,
    TRIM(CAST(segment AS VARCHAR)) AS treatment_arm,
    CAST(visit AS INTEGER) AS visit,
    CAST(conversion AS INTEGER) AS conversion,
    CAST(spend AS DOUBLE) AS spend
FROM raw.hillstrom_customers;
