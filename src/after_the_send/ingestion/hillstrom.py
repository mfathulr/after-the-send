"""Reproducible ingestion for the MineThatData Hillstrom Email Analytics dataset."""

from __future__ import annotations

import hashlib
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pandas as pd
import requests

from after_the_send.config import ProjectSettings, load_settings

logger = logging.getLogger(__name__)


def compute_sha256(file_path: Path) -> str:
    """Compute the SHA-256 hex digest of a file."""
    digest = hashlib.sha256()
    with file_path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _download_from_url(url: str, destination: Path, timeout: int = 60) -> None:
    """Download a file from an HTTP/HTTPS URL to destination."""
    logger.info("Downloading Hillstrom dataset from %s", url)
    response = requests.get(url, timeout=timeout)
    response.raise_for_status()
    destination.write_bytes(response.content)


def _fetch_via_sklift(destination: Path) -> None:
    """Fallback loader using scikit-uplift if the direct CSV URL is unreachable."""
    from sklift.datasets import fetch_hillstrom

    logger.info("Fetching Hillstrom dataset via scikit-uplift fallback.")
    bunch = fetch_hillstrom(target_col="all", return_X_y_t=False)
    df = bunch.data.copy()
    df["segment"] = bunch.treatment.values
    for col in bunch.target.columns:
        df[col] = bunch.target[col].values
    df.to_csv(destination, index=False)


def ingest_hillstrom_dataset(
    settings: ProjectSettings | None = None,
    force: bool = False,
) -> dict[str, Any]:
    """Download the Hillstrom dataset and write reproducible ingestion metadata."""
    resolved = settings or load_settings()
    source_cfg = resolved.data_sources["hillstrom"]
    raw_dir = resolved.data_raw_dir
    raw_dir.mkdir(parents=True, exist_ok=True)

    csv_path = raw_dir / source_cfg["raw_filename"]
    metadata_path = raw_dir / source_cfg["metadata_filename"]
    acquisition_method = "cached"

    if force or not csv_path.is_file():
        try:
            _download_from_url(source_cfg["source_url"], csv_path)
            acquisition_method = "direct_http"
        except requests.RequestException as exc:
            logger.warning(
                "Direct download failed (%s). Falling back to scikit-uplift.",
                exc,
            )
            _fetch_via_sklift(csv_path)
            acquisition_method = "scikit_uplift_fallback"

    df = pd.read_csv(csv_path)
    df.columns = [col.strip().lower() for col in df.columns]

    expected_rows = int(source_cfg["expected_rows"])
    expected_columns = [col.lower() for col in source_cfg["expected_columns"]]
    if len(df) != expected_rows:
        raise ValueError(
            f"Expected {expected_rows} rows in Hillstrom dataset, got {len(df)}."
        )
    missing_cols = [col for col in expected_columns if col not in df.columns]
    if missing_cols:
        raise ValueError(f"Missing expected columns in Hillstrom CSV: {missing_cols}")

    metadata: dict[str, Any] = {
        "dataset_name": source_cfg["name"],
        "source_url": source_cfg["source_url"],
        "documentation_url": source_cfg["documentation_url"],
        "acquisition_method": acquisition_method,
        "ingested_at_utc": datetime.now(timezone.utc).isoformat(),
        "raw_file": str(csv_path.relative_to(resolved.root_dir)).replace("\\", "/"),
        "sha256": compute_sha256(csv_path),
        "row_count": int(len(df)),
        "column_count": int(len(df.columns)),
        "columns": list(df.columns),
    }

    metadata_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
    logger.info(
        "Ingested Hillstrom dataset: %d rows, %d columns (method=%s, sha256=%s...)",
        metadata["row_count"],
        metadata["column_count"],
        acquisition_method,
        metadata["sha256"][:12],
    )
    return metadata


def load_raw_hillstrom(settings: ProjectSettings | None = None) -> pd.DataFrame:
    """Load the raw Hillstrom CSV with normalized lowercase column names and customer_id."""
    resolved = settings or load_settings()
    csv_path = resolved.data_raw_dir / resolved.data_sources["hillstrom"]["raw_filename"]
    if not csv_path.is_file():
        raise FileNotFoundError(
            f"Raw dataset not found at {csv_path}. Run 'after-the-send ingest' first."
        )
    df = pd.read_csv(csv_path)
    df.columns = [col.strip().lower() for col in df.columns]
    df.insert(0, "customer_id", range(1, len(df) + 1))
    return df
