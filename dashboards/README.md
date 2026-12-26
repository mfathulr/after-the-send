# After the Send: Interactive Experiment Readout & ROI Simulator

## Why a Simulator Instead of a Monitoring BI Dashboard?

The Hillstrom dataset is a **one-off 14-day randomized experiment** (64,000 customers) with no daily/weekly time-series telemetry. A traditional monitoring BI dashboard (built for recurring operational tracking and daily anomaly alerts) is not the right artifact for a point-in-time causal study.

Instead, **After the Send** separates deliverables cleanly by purpose:

- **Executive Decision Storytelling:** Delivered in the 10-slide presentation deck (`reports/after_the_send_executive_deck.pptx`) and structured markdown reports (`reports/*.md`).
- **Interactive Companion Tool (`dashboards/web/`):** Built with **React + Vite + Tailwind CSS + ECharts**, designed specifically for live stakeholder Q&A during executive review:
  1. **ROI & Break-Even Simulator:** Stress-test target audience, email cost per customer, and contribution margin live (waterfall profit bridge + break-even cost headroom).
  2. **Segment Explorer (HTE):** Filter pre-treatment customer segments with 95% confidence interval forest plots and formal H05 HC3 Wald interaction p-values.
  3. **Confirmatory Readout:** Inspect spend, conversion, and visit forest plots alongside parametric Welch vs non-parametric Bootstrap 95% CIs.

## Running Locally

```bash
# 1. Build DuckDB marts and export static snapshot
uv run after-the-send run-all

# 2. Build the React + Vite frontend (first time or after UI edits)
cd dashboards/web
npm install
npm run build
cd ../..

# 3. Launch on http://127.0.0.1:8050
uv run after-the-send dashboard
```

For static portfolio hosting (Cloudflare Pages / GitHub Pages / Vercel), the app uses `base: "./"` and automatically falls back to `public/data/dashboard-data.json` whenever `/api/dashboard-data` is unavailable.
