# Data Directory

Raw datasets, processed files, and exports are generated locally and excluded from Git via `.gitignore`.

## Subdirectories

- `raw/`: Original downloaded Hillstrom CSV and ingestion metadata JSON.
- `processed/`: Intermediate cleaned datasets if exported for local inspection.
- `exports/`: Clean analytical mart exports consumed by Power BI Desktop.

Run `uv run after-the-send ingest` (available starting Phase 02) to download the dataset reproducibly.
