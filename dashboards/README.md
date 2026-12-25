# After the Send: Local Interactive Web Dashboard

Instead of requiring a proprietary BI license or cloud account (Power BI / Tableau / Looker), **After the Send** ships with a zero-account, local-first interactive web dashboard backed directly by the DuckDB warehouse and Python statistical modules.

## Running Locally

```bash
# Ensure DuckDB marts are built first
uv run after-the-send ingest
uv run after-the-send build
uv run after-the-send marts

# Launch the local web dashboard on http://127.0.0.1:8050
uv run after-the-send dashboard
```

Optional host/port flags:

```bash
uv run after-the-send dashboard --host 127.0.0.1 --port 8050
```

## Dashboard Views

1. **Executive Overview:** Experiment quality gate (SRM & baseline SMD), arm-level KPI comparison, and explicit separation of statistical, practical, and economic significance.
2. **Experiment Performance:** Interactive Visit Rate, Conversion Rate, and Spend ATE forest plot with 95% confidence intervals and Holm-Bonferroni adjusted p-values.
3. **Customer Response (HTE):** Interactive segment dimension filter across all 6 pre-treatment dimensions, 95% CI lift chart, Benjamini-Hochberg adjusted p-values, and formal H05 interaction Wald tests.
4. **Business Impact Simulator:** Live scenario simulator (Conservative / Base Case / Optimistic presets + sliders for Target Audience, Email Cost/Customer, and Contribution Margin), clearly badged as explicit business assumptions.
