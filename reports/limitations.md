# Methodological & Data Limitations

Transparent documentation of limitations ensures stakeholders do not over-interpret experimental findings beyond what the data supports.

1. **Historical Context (2008 Dataset):** The Hillstrom Email Analytics Challenge reflects 2008 retail ecommerce behavior. Modern inbox filtering, mobile shopping, and omnichannel journeys may shift baseline engagement and conversion rates.
2. **No Actual Cost or Margin Data:** Campaign delivery costs, creative production costs, product COGS, and discount depth are absent from the dataset. All profit and ROI outputs are **scenario-based assumptions** and must be replaced with finance actuals before real budget sign-off.
3. **Short Observation Window (14 Days):** Outcomes are observed only for two weeks post-send. The dataset cannot measure pull-forward demand (cannibalizing purchases that would have happened in weeks 3-4), long-term customer retention, or Customer Lifetime Value (CLV).
4. **No Negative Guardrail Telemetry:** Unsubscribe rates, spam complaints, and email open/click timestamps are not recorded. High send frequency can erode long-term list value even when short-term spend lift is positive.
5. **High Spend Variance & Subgroup Power:** Because >98% of customers have `$0` spend, variance on `spend` is high. While overall ATE (`n > 21,000` per arm) is well-powered, subgroup HTE and uplift models have substantially wider confidence intervals and should be treated as exploratory until validated in a dedicated follow-up experiment.
6. **External Validity:** Results generalize only to customers who purchased within the prior 12 months, not to cold prospects or lapsed multi-year accounts.
