# Analysis Plan

This plan defines the exact analytical workflow executed across DuckDB SQL, reusable Python modules (`src/after_the_send/`), and step-by-step Jupyter Notebooks (`notebooks/`).

## 1. Dual-Track Execution Principle

Every analytical stage is executed in two complementary ways:

1. **Automated Pipeline (SQL + Python):** Reproducible, tested code in `sql/` and `src/after_the_send/` runnable via CLI (`uv run after-the-send ...`).
2. **Transparent Walkthrough (Jupyter Notebooks):** Interactive notebooks in `notebooks/` written with **Bahasa Indonesia** markdown explanations and **English** technical terms, walking through data checks, formulas, plots, and interpretations so reviewers can follow the full reasoning.

## 2. Stage-by-Stage Analytical Sequence

### Stage A: Data Quality & Experimental Validity (Phase 02)
- Ingest raw Hillstrom CSV and record SHA-256 checksum + row/column metadata.
- Validate schema with Pandera (64,000 rows, expected columns, domain constraints).
- Execute SRM chi-square test (1:1:1) and baseline covariate SMD across all three arms.
- Notebook: `notebooks/00_data_validation_and_srm.ipynb`.

### Stage B: Analytical Data Modeling (Phase 03)
- Build DuckDB layers: `raw.hillstrom_customers -> staging.stg_hillstrom_customers -> intermediate.int_customer_experiment -> marts.*`.
- Enforce grain `one row = one randomized customer`.
- Cross-check all SQL mart totals and rates against independent Python calculations in `tests/integration/`.

### Stage C: Exploratory Data Analysis (Phase 04)
- Profile customer demographics, historical spend (`history`), recency, tenure (`newbie`), channel, and geography.
- Inspect outcome distributions (`visit`, `conversion`, zero-inflated skewed `spend`) and investigate spend outliers without dropping them arbitrarily.
- Notebooks: `01_customer_profile.ipynb`, `02_experiment_distribution.ipynb`, `03_outcome_exploration.ipynb`, `04_preliminary_findings.ipynb`.

### Stage D: Confirmatory Experimental Inference (Phase 05)
- Estimate ITT ATE, absolute lift, and relative lift for `Mens vs Control`, `Womens vs Control`, and `Mens vs Womens`.
- Run two-proportion z-tests (with Wilson CIs) for `visit` and `conversion`.
- Run Welch's t-test, percentile bootstrap (5,000 iterations, seed `42`), and randomization/permutation inference (5,000 iterations, seed `42`) for `spend`.
- Apply Holm-Bonferroni correction across the two planned primary contrasts (`H01`, `H02`).
- Run OLS covariate-adjusted regression (using pre-treatment covariates only) as a precision/sensitivity check alongside primary ITT estimates.
- Notebooks: `05_primary_treatment_effect.ipynb` through `10_multiple_testing.ipynb`.

### Stage E: Heterogeneous Treatment Effects & Uplift (Phase 06)
- Estimate segment-level lift across recency, historical spend tiers, newbie status, prior mens/womens purchase flags, channel, and zip code.
- Test subgroup differences formally via treatment-by-segment interaction terms and Benjamini-Hochberg FDR control.
- Train exploratory uplift models (S-Learner, T-Learner) on an out-of-sample train/test split using baseline features only; evaluate via Qini curve / AUUC and compare simulated targeting policies against blanket sends.
- Notebooks: `11_segment_analysis.ipynb` through `14_targeting_policy.ipynb`.

### Stage F: Economic Scenarios, BI & Executive Delivery (Phase 07-08)
- Model conservative, base case, and optimistic financial scenarios at a 100,000-customer scale (`economics.py` + `15_economic_scenarios_and_recommendations.ipynb`).
- Document Power BI data model, DAX measures, and 4-page dashboard blueprint (`dashboards/`).
- Publish structured final reports (`reports/`).
