# Project Charter: After the Send

**Project ID:** DA04
**Domain:** Marketing & Growth Analytics
**Repository:** `after-the-send`
**Dataset:** MineThatData Hillstrom Email Analytics Challenge (64,000 randomized customers)
**Execution Model:** Local-first (Python 3.12+, DuckDB, SQL, Jupyter Notebooks, Local Web Dashboard)

## 1. Business Scenario

A retail ecommerce company runs promotional email campaigns targeting customers who purchased within the previous 12 months. The Marketing team ran a randomized experiment with three arms:

- **Mens Email** (Treatment A)
- **Womens Email** (Treatment B)
- **No Email** (Control)

Observed outcomes were tracked for two weeks post-campaign (`visit`, `conversion`, `spend`). Leadership needs rigorous evidence before scaling or reallocating campaign budget.

### Key Business Questions

1. Do the email campaigns increase customer engagement (`visit`)?
2. Do the email campaigns increase purchase conversion (`conversion`)?
3. Do the email campaigns generate incremental revenue (`spend` per randomized customer)?
4. Which campaign performs better (Mens Email vs Womens Email)?
5. Which customer segments respond most strongly to the campaigns?
6. Should the company email all customers, target specific segments, or reduce volume?
7. What is the estimated economic impact (incremental profit and ROI) at a 100,000-customer scale under explicit cost and margin assumptions?

## 2. Project Objectives

| Objective | Expected Outcome |
| --------- | ---------------- |
| Experiment validation | Verify randomization integrity (SRM), baseline balance (SMD), and data quality |
| Campaign effectiveness | Measure engagement, conversion, and spending lift against control |
| Incrementality measurement | Separate true incremental revenue from baseline organic purchasing |
| Customer segmentation | Quantify heterogeneous treatment effects and test segment interactions |
| Economic evaluation | Estimate incremental profit and ROI via configurable scenario assumptions |
| Decision support | Deliver actionable campaign allocation recommendations backed by evidence |

## 3. Scope

### In Scope

- Reproducible data ingestion and validation
- DuckDB analytical data modeling (`raw -> staging -> intermediate -> marts`)
- Dual-track analysis: modular SQL + Python package + step-by-step Jupyter Notebooks
- Intention-to-Treat (ITT) statistical inference, confidence intervals, bootstrap, randomization inference, and multiple-testing correction
- Segment heterogeneity analysis, interaction testing, and exploratory uplift modeling
- Scenario-based financial impact modeling
- Local interactive 4-page web dashboard (`localhost`) backed by DuckDB marts and live scenario simulator
- Executive summary and business recommendations

### Out of Scope

- Email delivery platform integration or real-time tracking
- Multi-touch marketing attribution
- Actual long-term customer lifetime value (CLV)
- Actual campaign profitability (dataset does not include real campaign costs or COGS)
- Production deployment of uplift models

## 4. KPI & Metric Framework

### Metric Hierarchy

| Tier | Metric | Definition |
| ---- | ------ | ---------- |
| Primary Business Metric | **Incremental Revenue / Customer (Spend ATE)** | `Total Spend / Assigned Customers` (Treatment minus Control) |
| Secondary Outcome | **Conversion Rate (CR)** | `Conversions / Assigned Customers` |
| Diagnostic Metric | **Visit Rate (VR)** | `Visits / Assigned Customers` |
| Economic Impact | **Incremental Profit ($)** | `(Audience * Spend ATE * Margin) - Campaign Cost` |
| Campaign Efficiency | **Incremental ROI (%)** | `(Incremental Profit / Campaign Cost) * 100%` |

### Metric Implementation Rules

- All denominators use **all randomized customers in each arm** (Intention-to-Treat), including customers with zero visits or zero spend.
- Every metric has a single source of truth defined in YAML/SQL and cross-checked in Python and Jupyter Notebooks.
- Economic parameters (audience size, cost per email, contribution margin) are explicitly labeled as **assumptions**, never treated as observed dataset facts.

## 5. Hypothesis Framework

Pre-specified hypotheses ($\alpha = 0.05$, 95% confidence level, 80% target power for future experiment planning):

| ID | Hypothesis | Null Hypothesis | Tier |
| -- | ---------- | --------------- | ---- |
| H01 | Mens Email increases spend per customer | `ATE = 0` | Primary contrast (Holm-Bonferroni) |
| H02 | Womens Email increases spend per customer | `ATE = 0` | Primary contrast (Holm-Bonferroni) |
| H03 | Mens Email increases conversion rate | `Difference = 0` | Secondary contrast |
| H04 | Womens Email increases conversion rate | `Difference = 0` | Secondary contrast |
| H05 | Treatment effect varies across customer segments | `Interaction effect = 0` | Exploratory heterogeneity |

## 6. Acceptance Criteria

- [ ] **Business requirements:** Business questions and stakeholder decisions documented.
- [ ] **Experiment design:** Treatment arms, control, randomization, and estimands defined.
- [ ] **Data acquisition:** Dataset ingestion is automated and reproducible.
- [ ] **Data quality:** Schema validation, SRM test, and baseline balance checks implemented.
- [ ] **Data engineering:** DuckDB SQL pipeline (`raw -> staging -> intermediate -> marts`) runs end-to-end.
- [ ] **Metric dictionary:** All KPIs have consistent SQL and Python definitions.
- [ ] **Exploratory analysis:** Customer profiles and outcomes explored in SQL and Notebooks.
- [ ] **Statistical inference:** ATE, CIs, p-values, bootstrap, randomization inference, and Holm-Bonferroni implemented.
- [ ] **Methodological validity:** ITT assumptions and causal limitations clearly documented.
- [ ] **Advanced analytics:** Segment treatment effects, interaction tests, and uplift evaluation completed.
- [ ] **Business intelligence:** Local interactive 4-page web dashboard running on localhost delivered.
- [ ] **Economic evaluation:** Scenario-based profit and ROI calculations tested and documented.
- [ ] **Business recommendations:** Actionable recommendations linked to statistical evidence and expected impact.
- [ ] **Executive communication:** Executive summary and final reports completed.
- [ ] **Reproducibility:** Full pipeline, tests (`pytest`), and documentation are reproducible locally.
