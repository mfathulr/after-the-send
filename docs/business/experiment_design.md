# Experiment Design Specification

## 1. Experiment Overview

- **Experiment ID:** `hillstrom_2008_email`
- **Source:** MineThatData Hillstrom Email Analytics Challenge (Kevin Hillstrom, 2008)
- **Population:** 64,000 retail customers who made at least one purchase within the prior 12 months
- **Unit of Randomization:** Individual customer (`one row = one randomized customer`)
- **Observation Window:** 14 days (2 weeks) following campaign send

## 2. Treatment Arms & Allocation

| Arm Label in Data | Experimental Role | Expected Allocation | Approximate Sample Size |
| ----------------- | ----------------- | ------------------- | ----------------------- |
| `Mens E-Mail` | Treatment A | 1/3 (~33.33%) | ~21,333 |
| `Womens E-Mail` | Treatment B | 1/3 (~33.33%) | ~21,333 |
| `No E-Mail` | Control (Holdout) | 1/3 (~33.33%) | ~21,333 |

## 3. Causal Estimand & Assignment Principle

- **Estimand:** Average Treatment Effect (ATE) under the potential outcomes framework:
  $$\text{ATE} = E[Y(1) - Y(0)] = E[Y \mid T = 1] - E[Y \mid T = 0]$$
- **Principle:** **Intention-to-Treat (ITT)**. Every customer is analyzed in the arm to which they were randomly assigned, regardless of whether they opened or clicked the email.
- **Outcome Population Rule:** Spend per customer includes all randomized customers (including `$0` spend). Conditioning spend on buyers only (`spend | conversion = 1`) is explicitly excluded as a primary causal estimand because treatment affects the probability of buying (post-treatment selection bias).

## 4. Planned Contrasts

| Contrast ID | Comparison | Role | Multiplicity Adjustment |
| ----------- | ---------- | ---- | ----------------------- |
| C1 | `Mens E-Mail` vs `No E-Mail` | Planned primary contrast | Holm-Bonferroni (family of 2 primary contrasts on Spend) |
| C2 | `Womens E-Mail` vs `No E-Mail` | Planned primary contrast | Holm-Bonferroni (family of 2 primary contrasts on Spend) |
| C3 | `Mens E-Mail` vs `Womens E-Mail` | Secondary head-to-head comparison | Reported alongside unadjusted and adjusted p-values |

## 5. Validity & Quality Gates

1. **Sample Ratio Mismatch (SRM):** Chi-square goodness-of-fit test against a 1:1:1 ratio at $\alpha = 0.01$.
   - Pass ($p \ge 0.01$): Proceed with causal inference.
   - Fail ($p < 0.01$): Flag as *experiment validity warning* and investigate before making recommendations.
2. **Baseline Covariate Balance:** Standardized Mean Difference (SMD) across pre-treatment covariates (`recency`, `history`, `mens`, `womens`, `newbie`, `channel`, `zip_code`). Target $|\text{SMD}| < 0.10$.
3. **Post-Treatment Leakage Guard:** Post-treatment variables (`visit`, `conversion`, `spend`) are never used as predictors in covariate adjustment or uplift modeling.
