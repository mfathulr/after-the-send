# After the Send: Local Interactive Web Dashboard

Instead of requiring a proprietary BI license or cloud account (Power BI / Tableau / Looker), **After the Send** ships with a modern local-first web application built with **React + Vite + Tailwind CSS + ECharts**, backed directly by the DuckDB warehouse and Python statistical modules.

## Running Locally

```bash
# 1. Ensure DuckDB marts are built
uv run after-the-send ingest
uv run after-the-send build
uv run after-the-send marts

# 2. Build the React + Vite frontend (first time or after UI edits)
cd dashboards/web
npm install
npm run build
cd ../..

# 3. Serve the built app + DuckDB JSON API on http://127.0.0.1:8050
uv run after-the-send dashboard
```

### Frontend Development Mode (Hot Reload)

Run the Python API on port `8050` (`uv run after-the-send dashboard`) and Vite dev server on port `5173` (`cd dashboards/web && npm run dev`). Vite proxies `/api/*` automatically to `http://127.0.0.1:8050`.

## Dashboard Views

1. **Executive Overview:** Quality gate (SRM & max |SMD|), arm-level KPI cards, explicit separation of statistical, practical, and economic significance, plus ECharts Spend and Funnel visualizations.
2. **Experiment Performance:** Custom-series ECharts Spend ATE forest plot with 95% confidence interval error bars and full Holm-Bonferroni inference table.
3. **Customer Response (HTE):** Interactive campaign arm & 6 pre-treatment segment filters, ECharts segment forest plot with 95% CI error bars, BH-adjusted p-values, and formal H05 Wald interaction badge.
4. **Business Impact Simulator:** Conservative / Base Case / Optimistic presets and live sliders (Target Audience, Email Cost/Customer, Contribution Margin) updating incremental profit, ROI, break-even email cost, and ECharts projections in real time.
