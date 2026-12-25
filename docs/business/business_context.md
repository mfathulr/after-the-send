# Business Context: After the Send

## 1. Company & Campaign Background

A multi-category retail ecommerce company runs promotional email campaigns aimed at customers who made at least one purchase during the preceding 12 months. The Marketing team regularly sends category-focused promotional emails:

- **Mens Merchandise Email:** Promotional offer highlighting menswear products.
- **Womens Merchandise Email:** Promotional offer highlighting womenswear products.

Historically, campaign performance was evaluated using raw post-campaign revenue and click-through metrics. While treated customers generated visible revenue after emails were sent, leadership recognized a critical commercial blind spot:

> **Core Principle:** A campaign that generates revenue is not necessarily a campaign that generates *incremental* revenue.

Customers who recently purchased from the store often return and buy organically even without receiving an email. Attributing all post-send spend to the campaign risks overstating marketing ROI and misallocating campaign budgets.

## 2. The Commercial Problem

Before committing budget to expand or automate email campaigns across a larger customer base (for example, 100,000 active customers), Commercial Strategy and Marketing leadership need causal evidence to determine:

1. Whether sending promotional emails actually creates incremental visits, conversions, and revenue compared with sending no email.
2. Whether Mens Email and Womens Email perform differently in generating incremental spend.
3. Whether the treatment effect is uniform across all customers or concentrated in specific customer segments.
4. Whether the incremental contribution margin justifies email delivery costs under realistic business assumptions.

## 3. Role & Decision Context

- **Analyst Role:** Senior Data Analyst (Marketing & Growth Analytics)
- **Analytical Mandate:** Translate randomized experiment outcomes into defensible, transparent business decisions, explicitly separating:
  1. **Observed experimental impact:** Effects directly estimable from the randomized data.
  2. **Estimated economic impact:** Scenario-based financial projections using explicit, configurable cost and margin assumptions.
  3. **Strategic recommendation:** Actionable targeting and experimentation next steps grounded in statistical evidence and known data limitations.

## 4. Known Context Limitations

- The experiment uses the historical 2008 MineThatData Hillstrom Email Analytics Challenge dataset (64,000 customers observed over a 2-week window).
- Actual email delivery cost, product COGS, and contribution margin are not recorded in the dataset and must be modeled transparently as assumptions.
- Transaction timestamps, product-level line items, and post-2-week retention/CLV are unavailable.
