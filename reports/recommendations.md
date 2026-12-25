# Strategic Recommendations

Every recommendation below follows the structured decision chain: **Finding -> Evidence -> Business Implication -> Recommended Action -> Expected Impact -> Risk -> Measurement Plan**.

---

## Recommendation 1: Continue Promotional Email Campaigns with Mens E-Mail as the Performance Benchmark

- **Finding:** Both email campaigns generated true incremental revenue beyond organic baseline purchasing, with `Mens E-Mail` delivering the strongest lift.
- **Evidence:** `Mens E-Mail` Spend ATE `+$0.7698` (`+117.9%`, Holm `p = 2.33e-07`, 95% CI `[$0.4851, $1.0545]`); `Womens E-Mail` Spend ATE `+$0.4244` (`+65.0%`, Holm `p = 0.0011`); head-to-head `Mens vs Womens` `+$0.3454` (`p = 0.0305`).
- **Business Implication:** Pausing email campaigns would forfeit high-ROI incremental revenue; auditing why the Mens creative outperformed the Womens creative can unlock further upside.
- **Recommended Action:** Retain promotional email in the lifecycle mix, adopt the `Mens E-Mail` offer/creative structure as the control benchmark, and run a creative diagnostic on `Womens E-Mail`.
- **Expected Impact:** Base-case projected incremental profit of `+$25,944` per 100,000 customers (`$0.01/email`, `35%` margin, assumption-driven).
- **Risk:** Repeated sends without frequency caps could induce list fatigue or higher unsubscribe rates not captured in a single 14-day window.
- **Measurement Plan:** Track 14-day incremental spend per randomized customer alongside unsubscribe rate and spam complaint rate as formal guardrail metrics.

---

## Recommendation 2: Test Category-Matched Targeting Rather Than Uniform Blanket Sends

- **Finding:** Customer responsiveness varies directionally by prior category preference and historical value, though spend-level interaction power is limited by high variance.
- **Evidence:** Stratified HTE analysis (`notebooks/11_segment_analysis.ipynb`) and interaction tests (`notebooks/12_treatment_interactions.ipynb`) show stronger directional lift when email category aligns with past purchase behavior.
- **Business Implication:** Sending the same creative to every customer leaves personalization value on the table, while overly narrow ML-only targeting risks leaving profitable customers uncontacted.
- **Recommended Action:** Run a follow-up randomized experiment comparing (a) blanket `Mens E-Mail`, (b) rule-based category-matched routing (`Mens E-Mail` to Mens/Both buyers, `Womens E-Mail` to Womens-only buyers), and (c) `No E-Mail` holdout.
- **Expected Impact:** Improved conversion efficiency and lower customer irrelevance without sacrificing broad reach.
- **Risk:** Rule-based routing may underperform if `Mens E-Mail` outperforms `Womens E-Mail` even among historical Womens buyers due to stronger promotional offer design.
- **Measurement Plan:** Pre-register primary spend contrast with 80% statistical power, Holm-Bonferroni correction, and SRM check at `alpha = 0.01`.

---

## Recommendation 3: Institutionalize a Persistent 5% to 10% Holdout Group

- **Finding:** Baseline control customers still generated `$0.6528/customer` (`$13,908` gross spend across 21,306 customers) with zero emails sent.
- **Evidence:** Nearly half of gross revenue observed in treated arms would have occurred organically without email intervention.
- **Business Implication:** Evaluating campaigns on raw post-send revenue without a holdout systematically overstates marketing ROI.
- **Recommended Action:** Maintain a permanent `5%-10%` randomized holdout group on recurring lifecycle campaigns and report incremental revenue alongside gross revenue in executive dashboards.
- **Expected Impact:** Continuous, bias-free tracking of true marketing incrementality and early detection of campaign fatigue.
- **Risk:** Minor short-term opportunity cost on the 5%-10% uncontacted holdout (~`$1,300` to `$2,600` base-case profit per 100,000 customers), far outweighed by preventing misallocated marketing spend.
- **Measurement Plan:** Quarterly incrementality audit via DuckDB pipeline + local web dashboard.
