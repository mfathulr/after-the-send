# Experiment Results & Statistical Inference

All primary causal estimates follow the **Intention-to-Treat (ITT)** principle over all 64,000 randomized customers (`one row = one randomized customer`), including zero-spend customers.

## 1. Experimental Validity Gate (Phase 02)

| Check | Result | Threshold | Status |
| ----- | ------ | --------- | ------ |
| Total randomized customers | `64,000` (`64,000` unique) | `64,000` | PASS |
| Missing values | `0` | `0` | PASS |
| Sample Ratio Mismatch (SRM) | `chi2 = 0.2025`, `p = 0.9037` | `p >= 0.01` | PASS |
| Baseline Covariate Balance (22 contrasts) | `max |SMD| = 0.0137` | `< 0.10` | PASS |
| Business rule integrity (`conversion <= visit`, `spend >= 0`) | `0` violations | `0` | PASS |

## 2. Arm-Level Overview

| Treatment Arm | Assigned Customers | Visit Rate | Conversion Rate | Average Spend (ITT) | Spend / Converter *(Diagnostic)* |
| ------------- | ------------------ | ---------- | --------------- | ------------------- | -------------------------------- |
| `Mens E-Mail` | 21,307 | 18.28% | 1.25% | `$1.4226` | `$113.53` |
| `Womens E-Mail` | 21,387 | 15.14% | 0.88% | `$1.0772` | `$121.89` |
| `No E-Mail` (Control) | 21,306 | 10.62% | 0.57% | `$0.6528` | `$114.00` |

## 3. Confirmatory Hypothesis Tests

| Contrast | Outcome | Abs. Lift | Rel. Lift | 95% CI | Raw p-value | Holm-Bonferroni p | Conclusion (`alpha=0.05`) |
| -------- | ------- | --------- | --------- | ------ | ----------- | ----------------- | ------------------------- |
| `Mens vs No E-Mail` (H01) | `spend` | `+$0.7698` | `+117.9%` | `[$0.4851, $1.0545]` | `1.16e-07` | `2.33e-07` | Reject $H_0$ |
| `Womens vs No E-Mail` (H02) | `spend` | `+$0.4244` | `+65.0%` | `[$0.1690, $0.6799]` | `0.0011` | `0.0011` | Reject $H_0$ |
| `Mens vs No E-Mail` (H03) | `conversion` | `+0.68 pp` | `+118.8%` | `[+0.50 pp, +0.86 pp]` | `1.52e-13` | `3.05e-13` | Reject $H_0$ |
| `Womens vs No E-Mail` (H04) | `conversion` | `+0.31 pp` | `+54.3%` | `[+0.15 pp, +0.47 pp]` | `0.0002` | `0.0002` | Reject $H_0$ |
| `Mens vs Womens` *(Secondary)* | `spend` | `+$0.3454` | `+32.1%` | `[$0.0326, $0.6583]` | `0.0305` | n/a | Significant (unadjusted) |

## 4. Robustness & Sensitivity Checks

- **Non-Parametric Bootstrap (5,000 iterations, seed `42`):** Percentile 95% CIs align closely with Welch's t-test CIs despite >98% zero-inflation in `spend`.
- **Randomization Inference (5,000 permutations, seed `42`):** Sharp-null permutation p-values confirm both primary spend contrasts remain strongly significant without parametric normality assumptions.
- **Covariate-Adjusted HC3 OLS:** Including pre-treatment covariates (`recency`, `history`, `mens`, `womens`, `newbie`, `channel`, `zip_code`) produces nearly identical ATE point estimates with slightly tighter standard errors.
