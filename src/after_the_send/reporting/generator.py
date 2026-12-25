"""End-to-end statistical and economic analysis runner and artifact exporter."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

import pandas as pd

from after_the_send.analytics import (
    estimate_segment_effects,
    run_economic_scenarios,
    run_primary_experiment_analysis,
    test_treatment_interactions,
)
from after_the_send.config import ProjectSettings, load_settings
from after_the_send.database import query_df

logger = logging.getLogger(__name__)


def run_analysis_suite(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> dict[str, pd.DataFrame]:
    """Run primary inference, segment HTE, interaction tests, and economic scenarios."""
    resolved = settings or load_settings()
    customer_df = query_df(
        "SELECT * FROM intermediate.int_customer_experiment",
        settings=resolved,
        db_path=db_path,
    )

    inference_df = run_primary_experiment_analysis(customer_df)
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

    economics_df = run_economic_scenarios(inference_df, settings=resolved)

    logger.info(
        "Analysis suite finished: %d inference rows, %d segment rows, %d economic scenarios.",
        len(inference_df),
        len(segments_df),
        len(economics_df),
    )
    return {
        "inference": inference_df,
        "segments": segments_df,
        "interactions": interactions_df,
        "economics": economics_df,
    }


def export_analysis_artifacts(
    results: dict[str, pd.DataFrame],
    settings: ProjectSettings | None = None,
) -> list[Path]:
    """Write CSV tables and a JSON summary snapshot to artifacts/."""
    resolved = settings or load_settings()
    tables_dir = resolved.root_dir / resolved.project["paths"]["artifacts_tables"]
    reports_dir = resolved.root_dir / resolved.project["paths"]["artifacts_reports"]
    tables_dir.mkdir(parents=True, exist_ok=True)
    reports_dir.mkdir(parents=True, exist_ok=True)

    written: list[Path] = []
    for name, df in results.items():
        csv_path = tables_dir / f"{name}_summary.csv"
        df.to_csv(csv_path, index=False)
        written.append(csv_path)

    summary_payload: dict[str, Any] = {
        name: df.fillna(value=0.0).to_dict(orient="records")
        for name, df in results.items()
    }
    json_path = reports_dir / "analysis_summary.json"
    json_path.write_text(json.dumps(summary_payload, indent=2), encoding="utf-8")
    written.append(json_path)

    logger.info("Exported %d analytical artifacts to artifacts/.", len(written))
    return written
