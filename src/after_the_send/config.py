"""Configuration loader for After the Send."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import yaml


def find_project_root(start_path: Path | None = None) -> Path:
    """Locate the repository root by searching upward for pyproject.toml."""
    current = (start_path or Path.cwd()).resolve()
    for candidate in (current, *current.parents):
        if (candidate / "pyproject.toml").is_file():
            return candidate
    raise FileNotFoundError(
        f"Could not locate pyproject.toml starting from {current}."
    )


def load_yaml_config(path: Path) -> dict[str, Any]:
    """Load a YAML configuration file safely."""
    if not path.is_file():
        raise FileNotFoundError(f"Configuration file not found: {path}")
    with path.open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    if not isinstance(data, dict):
        raise ValueError(f"Expected mapping in YAML config: {path}")
    return data


@dataclass(frozen=True)
class ProjectSettings:
    """Resolved project settings and relative filesystem paths."""

    root_dir: Path
    project: dict[str, Any]
    data_sources: dict[str, Any]
    experiment: dict[str, Any]
    metrics: dict[str, Any]
    economic_assumptions: dict[str, Any]

    @property
    def random_seed(self) -> int:
        """Global random seed for reproducible analyses."""
        return int(self.project["project"]["random_seed"])

    @property
    def data_raw_dir(self) -> Path:
        """Directory storing downloaded raw datasets."""
        return self.root_dir / self.project["paths"]["data_raw"]

    @property
    def data_processed_dir(self) -> Path:
        """Directory storing processed datasets."""
        return self.root_dir / self.project["paths"]["data_processed"]

    @property
    def data_exports_dir(self) -> Path:
        """Directory storing BI/reporting exports."""
        return self.root_dir / self.project["paths"]["data_exports"]

    @property
    def database_path(self) -> Path:
        """DuckDB database file path (overridable via AFTER_THE_SEND_DB_PATH)."""
        override = os.getenv("AFTER_THE_SEND_DB_PATH")
        if override:
            path = Path(override)
            return path if path.is_absolute() else self.root_dir / path
        return self.root_dir / self.project["paths"]["database"]

    @property
    def sql_dir(self) -> Path:
        """Root directory for modular SQL scripts."""
        return self.root_dir / self.project["paths"]["sql_dir"]

    @property
    def reports_dir(self) -> Path:
        """Root directory for final markdown reports."""
        return self.root_dir / self.project["paths"]["reports_dir"]


def load_settings(root_dir: Path | None = None) -> ProjectSettings:
    """Load all YAML project configurations from config/."""
    resolved_root = (root_dir or find_project_root()).resolve()
    config_dir = resolved_root / "config"
    return ProjectSettings(
        root_dir=resolved_root,
        project=load_yaml_config(config_dir / "project.yaml"),
        data_sources=load_yaml_config(config_dir / "data_sources.yaml"),
        experiment=load_yaml_config(config_dir / "experiment.yaml"),
        metrics=load_yaml_config(config_dir / "metrics.yaml"),
        economic_assumptions=load_yaml_config(config_dir / "economic_assumptions.yaml"),
    )
