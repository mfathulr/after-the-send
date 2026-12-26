"""Unit tests for configuration loading."""

from pathlib import Path

from after_the_send.config import find_project_root, load_settings


def test_find_project_root_returns_directory_with_pyproject() -> None:
    root = find_project_root()
    assert (root / "pyproject.toml").is_file()


def test_load_settings_reads_all_yaml_configs() -> None:
    settings = load_settings()
    assert settings.project["project"]["id"] == "after-the-send"
    assert settings.project["project"]["slug"] == "after-the-send"
    assert settings.random_seed == 42
    assert settings.data_sources["hillstrom"]["expected_rows"] == 64000
    assert settings.experiment["experiment"]["control_arm"] == "No E-Mail"
    assert settings.metrics["metrics"]["primary"]["column"] == "spend"
    assert settings.economic_assumptions["baseline_scenario"]["target_audience"] == 100000
    assert isinstance(settings.database_path, Path)
