# Metric Dictionary

All metrics use a single source of truth across `config/metrics.yaml`, DuckDB SQL marts, Python analytics modules, and Jupyter Notebooks.

## 1. Experiment & Outcome Metrics

| Metric Name | Tier | SQL / Mathematical Definition | Grain / Denominator | Notes |
| ----------- | ---- | ----------------------------- | ------------------- | ----- |
| `assigned_customers` | Experiment | `COUNT(*)` | Per arm (`segment`) | Must equal unique randomized customers |
| `visit_rate` | Diagnostic | `SUM(visit) / COUNT(*)` | All assigned customers | Binary outcome (`0` or `1`) |
| `conversion_rate` | Secondary | `SUM(conversion) / COUNT(*)` | All assigned customers | Denominator is assigned customers, not visitors |
| `average_spend` | Primary (OEC) | `SUM(spend) / COUNT(*)` | All assigned customers | Includes `$0` spend (ITT spend per randomized customer) |
| `total_spend` | Descriptive | `SUM(spend)` | Per arm | Observed gross spend, not incremental revenue |
| `spend_per_converter` | Diagnostic only | `SUM(spend) / NULLIF(SUM(conversion), 0)` | Converting customers only | Descriptive only; never used as a causal estimand |

## 2. Treatment Effect Metrics

| Metric Name | Formula | Notes |
| ----------- | ------- | ----- |
| `absolute_lift` (ATE) | $\text{Metric}_T - \text{Metric}_C$ | Reported in percentage points (pp) for rates and USD for spend |
| `relative_lift` | $\frac{\text{Metric}_T - \text{Metric}_C}{\text{Metric}_C} \times 100\%$ | Reported alongside absolute lift to avoid misleading base-rate effects |
| `ci_lower_95`, `ci_upper_95` | 95% confidence interval bounds | Wilson/Wald for proportions; Welch & percentile bootstrap for spend |
| `p_value`, `p_value_adjusted` | Two-sided test p-value & adjusted p-value | Holm-Bonferroni for primary contrasts; Benjamini-Hochberg for exploratory segments |

## 3. Economic Impact Metrics (Assumption-Driven)

All economic metrics below depend on explicit scenario assumptions defined in `config/economic_assumptions.yaml`:

| Metric Name | Formula | Label |
| ----------- | ------- | ----- |
| `target_audience` ($N$) | Configurable scenario input (default: `100,000`) | Assumption |
| `email_cost_per_customer` ($c$) | Configurable scenario input (default: `$0.01`) | Assumption |
| `contribution_margin` ($m$) | Configurable scenario input (default: `35%`) | Assumption |
| `campaign_cost` | $N \times c$ | Estimated |
| `incremental_revenue` | $N \times \text{ATE}_{\text{spend}}$ | Estimated |
| `incremental_contribution` | $\text{Incremental Revenue} \times m$ | Estimated |
| `incremental_profit` | $\text{Incremental Contribution} - \text{Campaign Cost}$ | Estimated |
| `incremental_roi` | $\frac{\text{Incremental Profit}}{\text{Campaign Cost}} \times 100\%$ | Estimated |

## 4. Data Quality & Guardrail Metrics

- **SRM p-value:** Chi-square goodness-of-fit p-value against expected 1:1:1 split (`srm_alpha = 0.01`).
- **Max Baseline SMD:** Maximum absolute Standardized Mean Difference across pre-treatment covariates (`threshold = 0.10`).
- **Rule Integrity Checks:** Zero nulls in required fields, `visit` and `conversion` strictly in `{0, 1}`, `spend >= 0`, and `conversion <= visit`.
