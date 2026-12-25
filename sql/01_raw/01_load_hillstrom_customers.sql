-- Phase 03: Load raw Hillstrom CSV into raw.hillstrom_customers
-- Grain: one row = one randomized customer (64,000 rows)
CREATE OR REPLACE TABLE raw.hillstrom_customers AS
SELECT *
FROM read_csv_auto('{{RAW_CSV_PATH}}', header = TRUE);
