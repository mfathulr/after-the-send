# Business Impact Evaluation (Scenario-Based Economics)

> **Explicit Assumption Notice:** The Hillstrom dataset does not include actual email delivery costs, COGS, or contribution margins. Every financial figure below is an **estimated economic projection** derived from observed Spend ATE combined with explicit, configurable assumptions in `config/economic_assumptions.yaml`.

## 1. Scenario Projections at 100,000 Target Audience

| Scenario | Cost / Email | Margin | Campaign | Campaign Cost | Incremental Revenue | Incremental Contribution | Incremental Profit | Incremental ROI | Break-Even Cost / Email |
| -------- | ------------ | ------ | -------- | ------------- | ------------------- | ------------------------ | ------------------ | --------------- | ----------------------- |
| Conservative | `$0.020` | `25%` | `Mens E-Mail` | `$2,000` | `$76,983` | `$19,246` | `+$17,246` | `862%` | `$0.192` |
| Conservative | `$0.020` | `25%` | `Womens E-Mail` | `$2,000` | `$42,441` | `$10,610` | `+$8,610` | `431%` | `$0.106` |
| **Base Case** | **`$0.010`** | **`35%`** | **`Mens E-Mail`** | **`$1,000`** | **`$76,983`** | **`$26,944`** | **`+$25,944`** | **`2,594%`** | **`$0.269`** |
| **Base Case** | **`$0.010`** | **`35%`** | **`Womens E-Mail`** | **`$1,000`** | **`$42,441`** | **`$14,854`** | **`+$13,854`** | **`1,385%`** | **`$0.149`** |
| Optimistic | `$0.005` | `45%` | `Mens E-Mail` | `$500` | `$76,983` | `$34,642` | `+$34,142` | `6,828%` | `$0.346` |
| Optimistic | `$0.005` | `45%` | `Womens E-Mail` | `$500` | `$42,441` | `$19,099` | `+$18,599` | `3,720%` | `$0.191` |

## 2. Commercial Interpretation

1. **High Margin of Safety:** Even under the conservative scenario (`$0.02/email`, `25%` margin), both campaigns remain solidly profitable. Email delivery cost would need to exceed `$0.269/email` (Mens) or `$0.149/email` (Womens) at a `35%` margin before incremental profit turns negative.
2. **Value of Choosing the Right Creative:** At 100,000 customers in the base case, deploying `Mens E-Mail` instead of `Womens E-Mail` generates `+$12,090` in additional incremental profit (assuming comparable audience response).
3. **Interactive Exploration:** Stakeholders can stress-test custom audience sizes, delivery costs, and margins live in the **Business Impact Simulator** tab of the local web dashboard (`uv run after-the-send dashboard`).
