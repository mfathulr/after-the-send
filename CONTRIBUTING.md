# Contributing to After the Send

## Development Workflow

This repository is built phase by phase (Phase 00 through Phase 08). Every meaningful change should be committed incrementally with clear conventional commit messages:

- `chore:` repository setup, configuration, tooling
- `docs:` documentation, business context, reports
- `feat:` Python modules, SQL models, CLI features
- `analysis:` Jupyter notebooks and exploratory/statistical findings
- `test:` unit, data quality, statistical, and integration tests
- `fix:` bug fixes

## Coding & Documentation Standards

1. **Python:** Follow PEP 8, use type hints, write clear docstrings, use `logging` instead of bare `print` in library modules, and avoid hardcoded absolute paths.
2. **SQL:** Keep queries modular, readable, idempotent, and documented with explicit grain comments.
3. **Notebooks:** Write all markdown explanations in **Bahasa Indonesia**, keeping established technical/domain terms (e.g., *Average Treatment Effect (ATE)*, *Intention-to-Treat (ITT)*, *Sample Ratio Mismatch (SRM)*, *confidence interval*, *p-value*, *uplift modeling*) in **English**. Ensure notebooks are transparent and reproducible top-to-bottom.
4. **Formatting:** Do not use em-dash characters anywhere in documentation, code, or notebooks.
5. **Git Hygiene:** Never commit sensitive files (`.env`, credentials, tokens), raw datasets, `.duckdb` binaries, `.pbix` files, or internal/AI/audit notes.

## Running Checks Locally

```bash
# Sync dependencies
uv sync

# Run all tests
uv run pytest
```
