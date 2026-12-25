# Technical Architecture: After the Send

## 1. Architectural Principles

**After the Send** follows a **local-first, configuration-driven, reproducible** architecture designed for a 64,000-row randomized marketing experiment:

- **DuckDB** provides fast, in-process analytical SQL without server overhead.
- **YAML configuration files** (`config/`) centralize dataset URLs, paths, random seeds, metric parameters, and economic assumptions.
- **Dual-track transparency:** Core transformations live in modular SQL (`sql/`) and reusable Python modules (`src/after_the_send/`), while Jupyter Notebooks (`notebooks/`) walk through every analytical step in Bahasa Indonesia (with English technical terms) so calculations can be inspected directly.
- **Reproducibility:** Fixed random seeds for bootstrap, permutation tests, and train/test splits; automated tests via `pytest`.

## 2. System Flow

```mermaid
flowchart LR
    A["Hillstrom Dataset\n(Public CSV, 64K rows)"] --> B["Python Ingestion\n(Download & Metadata)"]
    B --> C["Validation & Quality Gate\n(Pandera, SRM, Baseline SMD)"]
    C --> D["DuckDB Analytical Storage\n(Raw -> Staging -> Intermediate -> Marts)"]
    D --> E["Python Analytics & Notebooks\n(EDA, ITT Inference, HTE, Uplift, Economics)"]
    E --> F["Interactive Readout & ROI Simulator\n(React/Vite/ECharts companion on localhost)"]
    E --> G["Executive Reports\n(Markdown Findings & Recommendations)"]
```

## 3. Technology Stack

| Layer | Technology | Purpose |
| ----- | ---------- | ------- |
| Runtime & Packaging | Python 3.12+, `uv` | Dependency management and virtual environment |
| Analytical Storage | DuckDB | Local analytical SQL warehouse |
| Data Processing | Pandas, NumPy | Tabular manipulation and numerical computing |
| Data Validation | Pandera | Schema and business-rule assertions |
| Statistical Inference | SciPy, Statsmodels | Z-tests, Welch's t-test, CIs, multiple testing, regression |
| Uplift Modeling | scikit-uplift, scikit-learn | Exploratory heterogeneous treatment effect modeling |
| Notebooks & Charts | Jupyter, Matplotlib, Plotly | Step-by-step analytical walkthroughs and visuals |
| Interactive Companion | Modern Web App (React + Vite + Tailwind + ECharts + DuckDB API) | Live ROI simulator & segment explorer accompanying the PPTX deck |
| Testing | Pytest | Unit, data quality, statistical, and integration tests |

## 4. Data Modeling & Analytical Layers

### Core Grain

`one row = one randomized customer` (64,000 unique customers). No row multiplication is allowed across treatment arms.

### Logical Model

- **`dim_customer`:** `customer_id`, `recency`, `history`, `history_segment`, `mens`, `womens`, `newbie`, `channel`, `zip_code`
- **`dim_experiment`:** `experiment_id`, `experiment_name`, `assignment_ratio`, `observation_window_days`, `source`
- **`fact_experiment_outcome`:** `customer_id`, `experiment_id`, `treatment_arm`, `visit`, `conversion`, `spend`

### Physical DuckDB Layers

| Layer | SQL Folder | Primary Objects | Purpose |
| ----- | ---------- | --------------- | ------- |
| Setup | `sql/00_setup/` | Schemas (`raw`, `staging`, `intermediate`, `marts`) | Initialize DuckDB schemas |
| Raw | `sql/01_raw/` | `raw.hillstrom_customers` | Exact source load from CSV |
| Staging | `sql/02_staging/` | `staging.stg_hillstrom_customers` | Cleaned column names, types, surrogate `customer_id` |
| Intermediate | `sql/03_intermediate/` | `intermediate.int_customer_experiment` | Standardized treatment flags and customer segments |
| Marts | `sql/04_marts/` | `mart_experiment_overview`, `mart_treatment_effect`, `mart_segment_effect`, `mart_economic_impact` | Analysis-ready and BI-ready tables |
| Validation | `sql/05_validation/` | SQL assertion queries | Row counts, uniqueness, non-negative spend, consistency |

## 5. Package & CLI Design

The Python package lives under `src/after_the_send/` and exposes a consistent CLI via `uv run after-the-send`:

| Command | Description |
| ------- | ----------- |
| `after-the-send ingest` | Download Hillstrom dataset and write ingestion metadata |
| `after-the-send validate` | Run Pandera schema checks, SRM test, and baseline balance report |
| `after-the-send build` | Load raw CSV into DuckDB and execute staging/intermediate SQL |
| `after-the-send marts` | Build analytical mart tables and run SQL validation checks |
| `after-the-send analyze` | Run statistical inference, HTE, and economic scenario analysis |
| `after-the-send report` | Export summary tables and markdown report artifacts |
| `after-the-send run-all` | Execute the complete end-to-end pipeline |

## 6. Testing & Quality Standards

Minimum automated test coverage (`tests/`):

1. **Data Quality (`tests/data_quality/`):** 64,000 records, unique `customer_id`, 3 valid treatment arms, binary `visit`/`conversion`, non-negative `spend`, `conversion <= visit`, SRM warning on intentionally skewed samples.
2. **Integration (`tests/integration/`):** No duplicate customers in marts; SQL mart aggregations match independent Python calculations.
3. **Statistical (`tests/statistical/`):** ATE calculations verified on synthetic known-answer datasets, reproducible bootstrap CIs with fixed seed, exact Holm-Bonferroni p-value adjustments.
4. **Unit (`tests/unit/`):** Config loading, CLI commands, and economic scenario formulas (incremental revenue, contribution, profit, ROI).
