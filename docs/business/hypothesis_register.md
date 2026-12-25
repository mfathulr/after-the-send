# Hypothesis Register

All hypotheses below are pre-specified prior to inspecting experimental outcomes.

## 1. Global Statistical Parameters

- **Significance level ($\alpha$):** 0.05 (two-sided)
- **Confidence level:** 95%
- **SRM diagnostic threshold:** $\alpha_{\text{SRM}} = 0.01$
- **Target statistical power (for future experiment sizing):** 80%
- **Random seed (bootstrap & permutation):** `42`

## 2. Pre-Specified Hypotheses

| ID | Tier | Research Question | Null Hypothesis ($H_0$) | Alternative Hypothesis ($H_1$) | Primary Method | Supporting / Adjustment |
| -- | ---- | ----------------- | ----------------------- | ------------------------------ | -------------- | ----------------------- |
| H01 | Primary (Confirmatory) | Does Mens Email increase average spend per randomized customer vs No Email? | $\text{ATE}_{\text{spend, Mens}} = 0$ | $\text{ATE}_{\text{spend, Mens}} \neq 0$ | Welch's t-test | Bootstrap 95% CI, randomization inference, Holm-Bonferroni ($m=2$) |
| H02 | Primary (Confirmatory) | Does Womens Email increase average spend per randomized customer vs No Email? | $\text{ATE}_{\text{spend, Womens}} = 0$ | $\text{ATE}_{\text{spend, Womens}} \neq 0$ | Welch's t-test | Bootstrap 95% CI, randomization inference, Holm-Bonferroni ($m=2$) |
| H03 | Secondary | Does Mens Email increase conversion rate vs No Email? | $p_{\text{conv, Mens}} - p_{\text{conv, Ctrl}} = 0$ | $p_{\text{conv, Mens}} - p_{\text{conv, Ctrl}} \neq 0$ | Two-proportion z-test | Wilson 95% CI, Holm-Bonferroni |
| H04 | Secondary | Does Womens Email increase conversion rate vs No Email? | $p_{\text{conv, Womens}} - p_{\text{conv, Ctrl}} = 0$ | $p_{\text{conv, Womens}} - p_{\text{conv, Ctrl}} \neq 0$ | Two-proportion z-test | Wilson 95% CI, Holm-Bonferroni |
| H05 | Exploratory (HTE) | Does the treatment effect vary across pre-treatment customer segments? | $\beta_{\text{treatment} \times \text{segment}} = 0$ | $\beta_{\text{treatment} \times \text{segment}} \neq 0$ | Interaction regression + stratified ATE | Benjamini-Hochberg FDR across exploratory subgroup tests |

## 3. Interpretation Rules

- A p-value is **never** interpreted as the probability that $H_0$ is true.
- Statistical significance alone is insufficient for rollout; every finding must distinguish:
  1. **Statistical significance** (evidence against zero effect),
  2. **Practical significance** (meaningful magnitude of lift), and
  3. **Economic significance** (positive net incremental profit and ROI under explicit assumptions).
- Exploratory subgroup results (H05) are hypothesis-generating and must be supported by formal interaction tests before informing targeting policy.
