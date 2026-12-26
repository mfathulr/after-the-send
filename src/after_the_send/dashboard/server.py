"""Local HTTP + JSON API server for the After the Send interactive web dashboard."""

from __future__ import annotations

import json
import logging
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pandas as pd

from after_the_send.analytics import (
    bootstrap_mean_difference,
    estimate_segment_effects,
    run_primary_experiment_analysis,
    test_treatment_interactions,
)
from after_the_send.config import ProjectSettings, load_settings
from after_the_send.database import query_df
from after_the_send.ingestion import load_raw_hillstrom
from after_the_send.validation import run_full_validation

logger = logging.getLogger(__name__)


def build_dashboard_payload(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Assemble all analytical datasets needed by the 4-page web dashboard."""
    resolved = settings or load_settings()

    overview_df = query_df(
        "SELECT * FROM marts.mart_experiment_overview",
        settings=resolved,
        db_path=db_path,
    )
    customer_df = query_df(
        "SELECT * FROM intermediate.int_customer_experiment",
        settings=resolved,
        db_path=db_path,
    )

    raw_df = load_raw_hillstrom(settings=resolved)
    validation = run_full_validation(raw_df, settings=resolved)

    inference_df = run_primary_experiment_analysis(customer_df)

    # Non-parametric bootstrap 95% CIs for spend robustness verification
    robustness_rows = []
    for cid, t_arm, c_arm in (
        ("mens_vs_control", "Mens E-Mail", "No E-Mail"),
        ("womens_vs_control", "Womens E-Mail", "No E-Mail"),
        ("mens_vs_womens", "Mens E-Mail", "Womens E-Mail"),
    ):
        t_vals = customer_df.loc[customer_df["treatment_arm"] == t_arm, "spend"].to_numpy()
        c_vals = customer_df.loc[customer_df["treatment_arm"] == c_arm, "spend"].to_numpy()
        boot = bootstrap_mean_difference(
            t_vals,
            c_vals,
            n_iterations=2000,
            confidence_level=0.95,
            seed=resolved.random_seed,
        )
        robustness_rows.append(
            {
                "contrast_id": cid,
                "treatment_arm": t_arm,
                "control_arm": c_arm,
                "observed_ate": boot.observed_diff,
                "bootstrap_ci_lower_95": boot.ci_lower,
                "bootstrap_ci_upper_95": boot.ci_upper,
                "bootstrap_se": boot.bootstrap_se,
                "n_iterations": boot.n_iterations,
                "seed": boot.seed,
            }
        )

    seg_mens = estimate_segment_effects(customer_df, treatment_arm="Mens E-Mail")
    seg_womens = estimate_segment_effects(customer_df, treatment_arm="Womens E-Mail")
    segments_df = pd.concat([seg_mens, seg_womens], ignore_index=True)

    inter_mens = test_treatment_interactions(
        customer_df, treatment_arm="Mens E-Mail", outcome_col="spend"
    )
    inter_womens = test_treatment_interactions(
        customer_df, treatment_arm="Womens E-Mail", outcome_col="spend"
    )
    interactions_df = pd.concat([inter_mens, inter_womens], ignore_index=True)

    return {
        "meta": {
            "project_name": resolved.project["project"]["name"],
            "project_id": resolved.project["project"]["id"],
            "dataset": resolved.data_sources["hillstrom"]["name"],
            "observation_window_days": resolved.experiment["experiment"]["observation_window_days"],
            "random_seed": resolved.random_seed,
        },
        "validity": {
            "overall_status": validation.overall_status,
            "row_count": validation.row_count,
            "srm_status": validation.srm.status,
            "srm_p_value": validation.srm.p_value,
            "max_abs_smd": validation.max_abs_smd,
            "all_covariates_balanced": validation.all_covariates_balanced,
        },
        "overview": overview_df.to_dict(orient="records"),
        "inference": inference_df.fillna(value=0.0).to_dict(orient="records"),
        "robustness": robustness_rows,
        "segments": segments_df.to_dict(orient="records"),
        "interactions": interactions_df.to_dict(orient="records"),
        "economic_assumptions": resolved.economic_assumptions,
    }


def export_dashboard_snapshot(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> Path:
    """Export a static JSON snapshot to dashboards/web/public/data/ for static hosting."""
    resolved = settings or load_settings()
    payload = build_dashboard_payload(settings=resolved, db_path=db_path)
    out_path = resolved.root_dir / "dashboards" / "web" / "public" / "data" / "dashboard-data.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    logger.info("Exported static dashboard snapshot to %s", out_path)
    return out_path


def _make_handler(web_dir: Path, payload_bytes: bytes) -> type[SimpleHTTPRequestHandler]:
    """Create an HTTP request handler serving static web assets and /api/dashboard-data."""

    class DashboardRequestHandler(SimpleHTTPRequestHandler):
        def __init__(self, *args: Any, **kwargs: Any) -> None:
            super().__init__(*args, directory=str(web_dir), **kwargs)

        def do_GET(self) -> None:  # noqa: N802
            if self.path == "/api/dashboard-data":
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Content-Length", str(len(payload_bytes)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(payload_bytes)
                return
            super().do_GET()

        def log_message(self, format: str, *args: Any) -> None:
            logger.info("HTTP %s", format % args)

    return DashboardRequestHandler


def serve_dashboard(
    host: str = "127.0.0.1",
    port: int = 8050,
    settings: ProjectSettings | None = None,
) -> None:
    """Build live analytical payload from DuckDB and serve the React/Vite dashboard on localhost."""
    resolved = settings or load_settings()
    web_dir = resolved.root_dir / "dashboards" / "web" / "dist"
    if not (web_dir / "index.html").is_file():
        raise FileNotFoundError(
            f"Built dashboard bundle not found in {web_dir}. "
            "Run 'npm install && npm run build' inside dashboards/web first."
        )

    logger.info("Building dashboard analytical payload from DuckDB...")
    payload = build_dashboard_payload(settings=resolved)
    payload_bytes = json.dumps(payload).encode("utf-8")

    handler = _make_handler(web_dir=web_dir, payload_bytes=payload_bytes)
    server = ThreadingHTTPServer((host, port), handler)
    logger.info("After the Send dashboard running at http://%s:%d", host, port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        logger.info("Shutting down dashboard server.")
    finally:
        server.server_close()
