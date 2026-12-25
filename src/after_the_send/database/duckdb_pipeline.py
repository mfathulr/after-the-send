"""Idempotent DuckDB SQL pipeline runner for After the Send."""

from __future__ import annotations

import logging
from pathlib import Path

import duckdb
import pandas as pd

from after_the_send.config import ProjectSettings, load_settings

logger = logging.getLogger(__name__)

MART_TABLES = (
    "mart_experiment_overview",
    "mart_treatment_effect",
    "mart_segment_effect",
    "mart_economic_impact",
)


def _execute_sql_directory(
    conn: duckdb.DuckDBPyConnection,
    sql_dir: Path,
    replacements: dict[str, str] | None = None,
) -> list[str]:
    """Execute all .sql files in sorted order inside sql_dir."""
    executed: list[str] = []
    for sql_file in sorted(sql_dir.glob("*.sql")):
        sql_text = sql_file.read_text(encoding="utf-8")
        if replacements:
            for key, value in replacements.items():
                sql_text = sql_text.replace(key, value)
        logger.info("Executing SQL script: %s", sql_file.name)
        conn.execute(sql_text)
        executed.append(sql_file.name)
    return executed


def build_base_layers(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> list[str]:
    """Create schemas and build raw, staging, and intermediate layers in DuckDB."""
    resolved = settings or load_settings()
    target_db = db_path or resolved.database_path
    target_db.parent.mkdir(parents=True, exist_ok=True)

    raw_csv = resolved.data_raw_dir / resolved.data_sources["hillstrom"]["raw_filename"]
    if not raw_csv.is_file():
        raise FileNotFoundError(
            f"Raw dataset not found at {raw_csv}. Run 'after-the-send ingest' first."
        )

    replacements = {"{{RAW_CSV_PATH}}": raw_csv.resolve().as_posix()}
    executed: list[str] = []
    with duckdb.connect(str(target_db)) as conn:
        for folder in ("00_setup", "01_raw", "02_staging", "03_intermediate"):
            executed.extend(
                _execute_sql_directory(conn, resolved.sql_dir / folder, replacements)
            )
    logger.info("Built base DuckDB layers at %s (%d scripts).", target_db, len(executed))
    return executed


def build_marts(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> tuple[list[str], pd.DataFrame]:
    """Build analytical marts in DuckDB and run SQL validation assertions."""
    resolved = settings or load_settings()
    target_db = db_path or resolved.database_path
    if not target_db.is_file():
        raise FileNotFoundError(
            f"DuckDB database not found at {target_db}. Run 'after-the-send build' first."
        )

    with duckdb.connect(str(target_db)) as conn:
        executed = _execute_sql_directory(conn, resolved.sql_dir / "04_marts")

    validation_df = validate_sql_marts(settings=resolved, db_path=target_db)
    failures = validation_df[validation_df["violation_count"] > 0]
    if not failures.empty:
        raise ValueError(
            f"SQL mart validation failed with violations:\n{failures.to_string(index=False)}"
        )

    logger.info("Built %d analytical mart scripts and passed all SQL checks.", len(executed))
    return executed, validation_df


def validate_sql_marts(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> pd.DataFrame:
    """Run SQL validation assertions and return results as a DataFrame."""
    resolved = settings or load_settings()
    target_db = db_path or resolved.database_path
    val_script = resolved.sql_dir / "05_validation" / "01_validate_marts.sql"
    sql_text = val_script.read_text(encoding="utf-8")
    with duckdb.connect(str(target_db), read_only=True) as conn:
        return conn.execute(sql_text).df()


def export_marts_to_csv(
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> list[Path]:
    """Export analytical mart tables to data/exports/ for BI consumption."""
    resolved = settings or load_settings()
    target_db = db_path or resolved.database_path
    exports_dir = resolved.data_exports_dir
    exports_dir.mkdir(parents=True, exist_ok=True)

    exported_paths: list[Path] = []
    with duckdb.connect(str(target_db), read_only=True) as conn:
        for table in MART_TABLES:
            df = conn.execute(f"SELECT * FROM marts.{table}").df()
            out_path = exports_dir / f"{table}.csv"
            df.to_csv(out_path, index=False)
            exported_paths.append(out_path)
    logger.info("Exported %d mart CSV files to %s.", len(exported_paths), exports_dir)
    return exported_paths


def query_df(
    sql: str,
    settings: ProjectSettings | None = None,
    db_path: Path | None = None,
) -> pd.DataFrame:
    """Execute a read-only SQL query against the DuckDB warehouse and return a DataFrame."""
    resolved = settings or load_settings()
    target_db = db_path or resolved.database_path
    with duckdb.connect(str(target_db), read_only=True) as conn:
        return conn.execute(sql).df()
