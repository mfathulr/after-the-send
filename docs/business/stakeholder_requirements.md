# Stakeholder Requirements

## 1. Primary Stakeholders

| Stakeholder | Core Concern | Decision Supported |
| ----------- | ------------ | ------------------ |
| Head of Marketing | Do email campaigns drive real incremental purchases, and which creative/category wins? | Campaign continuation, creative selection, and send-volume strategy |
| Commercial Strategy / Finance | Does incremental revenue translate into positive incremental profit and ROI? | Budget allocation and break-even cost/margin guardrails |
| CRM / Lifecycle Operations | Should every customer receive the same email, or should we target specific segments? | Audience segmentation, targeting rules, and persistent holdout policy |
| Analytics & Data Leadership | Is the experiment trustworthy, statistically sound, and reproducible? | Sign-off on experimental validity (SRM, ITT, multiple-testing rigor) |

## 2. Functional Requirements

1. **Trustworthiness Gate:** Validate sample ratio balance (SRM), baseline covariate balance (SMD), and outcome data integrity before interpreting any lift.
2. **Primary Causal Estimate:** Report Intention-to-Treat (ITT) Average Treatment Effect (ATE) on spend per randomized customer, alongside conversion rate and visit rate.
3. **Uncertainty & Multiplicity:** Present 95% confidence intervals, p-values, bootstrap intervals, randomization inference, and Holm-Bonferroni adjustments rather than bare point estimates.
4. **Segment & Targeting Insights:** Evaluate heterogeneous treatment effects across recency, historical spend, customer tenure (newbie vs existing), prior category preference, channel, and geography, backed by formal interaction tests and exploratory uplift modeling.
5. **Scenario-Based Economics:** Provide configurable financial scenarios (conservative, base case, optimistic) that separate statistical significance, practical significance, and economic significance.
6. **Transparent Walkthroughs:** Provide both modular DuckDB SQL / Python pipelines and step-by-step Jupyter Notebooks (markdown in Bahasa Indonesia with English technical terms) so technical and business reviewers can trace every calculation.
7. **Executive Delivery:** Deliver a 4-page Power BI dashboard blueprint (with DAX measures) and concise executive reports structured as `Observation -> Evidence -> Interpretation -> Business Implication -> Recommendation`.

## 3. Non-Functional Requirements

- **Local-first reproducibility:** End-to-end execution via `uv` and DuckDB without external server dependencies.
- **Explicit assumptions:** Never fabricate cost/margin data or present assumptions as observed facts.
- **Clean version control:** Incremental Git commits; no sensitive credentials, raw data binaries, or internal audit notes committed.
