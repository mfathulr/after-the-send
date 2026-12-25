# Customer Segment Findings (HTE & Uplift Modeling)

## 1. Analytical Caution

Subgroup treatment effects in Phase 06 are **exploratory (H05)**. To avoid false positives from inspecting many subgroups simultaneously, all subgroup p-values are adjusted using **Benjamini-Hochberg (FDR)**, and heterogeneity across dimensions is tested formally via **HC3-robust OLS treatment-by-segment interaction Wald tests**.

## 2. Key Segment Observations

1. **Historical Spend Tier (`history_tier`):** Higher historical spenders (`High ($350+)`) show larger point estimates of incremental spend than low historical spenders (`Low (<$100)`), though confidence intervals widen considerably due to higher spend variance.
2. **Prior Category Preference (`prior_category_preference`):** Customers with prior purchases matching the email category (`Mens Only` / `Both Mens & Womens` for `Mens E-Mail`; `Womens Only` for `Womens E-Mail`) exhibit stronger directional response, particularly on conversion rate.
3. **Customer Tenure (`customer_tenure`):** Existing customers generally exhibit higher baseline conversion and larger spend point lifts than newbies, though both groups show positive directional lift from `Mens E-Mail`.
4. **Interaction Test Reality Check:** On continuous `spend`, extreme zero-inflation limits statistical power to detect moderate segment interactions. On binary `conversion`, interaction signals are sharper, reinforcing that targeting policies should rely on interpretable, high-confidence business rules rather than overfitting noisy micro-segments.

## 3. Exploratory Uplift Modeling & Targeting Policy

- **Validation Discipline:** S-Learner (`SoloModel`) and T-Learner (`TwoModels`) Random Forest models were trained on a `70%` stratified training split using **pre-treatment baseline features only** and evaluated strictly out-of-sample on the `30%` held-out test set (`seed = 42`).
- **Policy Takeaway:** Because digital email delivery cost is very low (`$0.01/email` base case) while average treatment effect is positive across broad segments, aggressive audience pruning (e.g., emailing only Top 20%) sacrifices substantial total incremental revenue. Selective uplift-based targeting becomes most valuable when marginal send costs rise or when email fatigue / unsubscribe penalties are explicitly priced in.
