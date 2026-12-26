# After the Send

**Marketing Experimentation & Incrementality Analytics**

> *A campaign that generates revenue is not necessarily a campaign that generates incremental revenue.*

- **Live Interactive Readout & ROI Simulator:** https://after-the-send.pages.dev
- **Executive Presentation Deck:** [reports/after_the_send_executive_deck.pptx](./reports/after_the_send_executive_deck.pptx)

## Overview

**After the Send** is a local-first, reproducible marketing experimentation case study built around the [MineThatData Hillstrom Email Analytics Challenge](https://blog.minethatdata.com/2008/03/minethatdata-e-mail-analytics-and-data.html?m=0) dataset (64,000 randomized retail customers across three arms: **Mens Email**, **Womens Email**, and **No Email** control).

Rather than stopping at basic conversion rate comparisons, this project evaluates the full causal and commercial impact of email campaigns:

1. **Experimental Validity:** Sample Ratio Mismatch (SRM) checks, baseline covariate balance (Standardized Mean Difference), and data quality gates.
2. **Average Treatment Effect (ATE):** Intention-to-Treat (ITT) estimation on spend per randomized customer (primary), conversion rate (secondary), and visit rate (diagnostic).
3. **Statistical Inference:** Two-proportion z-tests, Welch's t-test, Wilson and bootstrap confidence intervals, randomization inference, and Holm-Bonferroni multiple-testing correction.
4. **Heterogeneous Treatment Effects (HTE):** Segment-level lift, interaction testing, exploratory uplift modeling, and targeting policy evaluation.
5. **Economic Decision Support:** Scenario-based incremental revenue, contribution margin, profit, and ROI modeling under explicit, configurable assumptions.

Every analytical step is implemented both in modular **DuckDB SQL / Python** pipelines and documented transparently step-by-step in **Jupyter Notebooks** (written in Bahasa Indonesia with standard English technical terms).

## Tech Stack

- **Language & Environment:** Python 3.12+, `uv`
- **Analytical Database:** DuckDB + modular SQL (`raw -> staging -> intermediate -> marts`)
- **Data & Statistics:** Pandas, NumPy, SciPy, Statsmodels, Pandera, scikit-uplift
- **Notebooks & Visualization:** Jupyter, Matplotlib, Plotly
- **Decision Delivery & Interactive Companion:** 10-slide Executive PPTX Deck (`python-pptx`) + Local Interactive Readout & ROI Simulator (React + Vite + Tailwind CSS + ECharts backed by DuckDB API on `localhost:8050`)
- **Testing:** Pytest

## Project Structure

```plaintext
after-the-send/
├── README.md
├── PROJECT_CHARTER.md
├── ARCHITECTURE.md
├── CONTRIBUTING.md
├── LICENSE
├── pyproject.toml
├── Makefile
├── .env.example
├── config/                 # YAML configs for project, data, metrics, experiment, economics
├── data/                   # Local data directories (raw/processed/exports gitignored)
├── database/               # Local DuckDB database file (gitignored)
├── sql/                    # Modular DuckDB SQL transformations & validations
├── src/after_the_send/     # Reusable Python package & CLI
├── notebooks/              # Step-by-step analysis notebooks (Bahasa Indonesia + English terms)
├── dashboards/             # Interactive Readout & ROI Simulator (React/Vite/ECharts companion to PPTX)
├── docs/                   # Business, data, methodology, metrics, and decision docs
├── reports/                # Final executive reports & recommendations
├── tests/                  # Unit, data quality, statistical, and integration tests
└── artifacts/              # Generated figures, tables, and reports (gitignored)
```

## Quick Start

```bash
# 1. Install dependencies
uv sync

# 2. Run test suite
uv run pytest

# 3. Inspect CLI commands
uv run after-the-send --help
```

## Documentation

- [PROJECT_CHARTER.md](./PROJECT_CHARTER.md): Business context, objectives, scope, KPI hierarchy, hypotheses, and acceptance criteria.
- [ARCHITECTURE.md](./ARCHITECTURE.md): System design, DuckDB data layers, engineering standards, and testing standards.
- [CONTRIBUTING.md](./CONTRIBUTING.md): Development workflow, coding standards, notebook conventions, and Git commit guidelines.

## License

MIT License. See [LICENSE](./LICENSE) for details.
