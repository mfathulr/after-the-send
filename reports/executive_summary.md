# Executive Summary: After the Send

**Project:** After the Send (DA04: Marketing Experimentation & Incrementality Analytics)
**Dataset:** MineThatData Hillstrom Email Analytics Challenge (64,000 randomized retail customers, 14-day observation window)

## Bottom Line

**Yes, promotional email campaigns generated statistically and economically meaningful incremental revenue.**

- **Observed Experimental Impact:** Both `Mens E-Mail` (`+$0.7698` spend/customer, `+117.9%`, Holm-adjusted `p = 2.33e-07`) and `Womens E-Mail` (`+$0.4244` spend/customer, `+65.0%`, Holm-adjusted `p = 0.0011`) produced statistically significant incremental revenue compared with sending `No E-Mail` (`$0.6528` baseline).
- **Campaign Winner:** `Mens E-Mail` outperformed `Womens E-Mail` across all funnel stages: `+3.14 pp` visit rate (`p = 3.80e-18`), `+0.37 pp` conversion rate (`p = 0.0002`), and `+$0.3454` spend per customer (`p = 0.0305`).
- **Estimated Economic Impact (Assumption-Driven):** At a 100,000-customer scale under base-case assumptions (`$0.01/email` delivery cost, `35%` contribution margin), projected incremental profit is `+$25,944` (`ROI 2,594%`) for `Mens E-Mail` and `+$13,854` (`ROI 1,385%`) for `Womens E-Mail`.
- **Trustworthiness Gate:** Passed with zero missing values, zero business-rule violations, balanced 1:1:1 randomization (`SRM chi2 = 0.2025`, `p = 0.9037`), and balanced pre-treatment covariates (`max |SMD| = 0.0137 < 0.10`).

## Key Decision Summary

| Dimension | Finding | Implication |
| --------- | ------- | ----------- |
| Statistical significance | Both primary spend contrasts (`H01`, `H02`) and conversion contrasts (`H03`, `H04`) remain significant after Holm-Bonferroni correction and are confirmed by bootstrap and permutation tests. | Observed lifts are not sampling noise. |
| Practical significance | Spend lifts are driven primarily by higher purchase conversion (`+118.8%` Mens, `+54.3%` Womens) rather than larger average order size among buyers (~`$114` to `$122`). | Creative and offer optimization should focus on driving incremental purchase trips. |
| Economic significance *(assumptions)* | Break-even email cost is `$0.269/email` (Mens) and `$0.149/email` (Womens) at 35% margin, leaving substantial safety margin over typical digital email costs. | Broad email deployment is financially resilient unless unsubscribe/fatigue costs are severe. |
| Strategic recommendation | Prioritize category-matched sends (`Mens E-Mail` as primary benchmark), keep a persistent `5%-10%` holdout group, and validate targeted vs blanket rules in a follow-up experiment. | Protects long-term incrementality measurement while scaling profitable sends. |
