"""Integration tests verifying DuckDB SQL layers and SQL-to-Python metric parity."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest

from after_the_send.config import load_settings
from after_the_send.database import build_base_layers, build_marts, query_df
from after_the_send.ingestion import ingest_hillstrom_dataset, load_raw_hillstrom


@pytest.fixture(scope="module")
def built_test_db(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Build a fresh temporary DuckDB database for integration verification."""
    settings = load_settings()
    ingest_hillstrom_dataset(settings=settings, force=False)
    db_path = tmp_path_factory.mktemp("duckdb") / "test_after_the_send.duckdb"
    build_base_layers(settings=settings, db_path=db_path)
    build_marts(settings=settings, db_path=db_path)
    return db_path


def test_no_duplicate_customers_in_intermediate_layer(built_test_db: Path) -> None:
    df = query_df(
        "SELECT COUNT(*) AS n_rows, COUNT(DISTINCT customer_id) AS n_unique "
        "FROM intermediate.int_customer_experiment",
        db_path=built_test_db,
    )
    assert int(df.loc[0, "n_rows"]) == 64000
    assert int(df.loc[0, "n_unique"]) == 64000


def test_sql_overview_mart_matches_independent_python_aggregation(
    built_test_db: Path,
) -> None:
    raw_df = load_raw_hillstrom()
    sql_overview = query_df(
        "SELECT * FROM marts.mart_experiment_overview",
        db_path=built_test_db,
    ).set_index("treatment_arm")

    py_overview = raw_df.groupby("segment").agg(
        assigned_customers=("customer_id", "count"),
        visit_rate=("visit", "mean"),
        conversion_rate=("conversion", "mean"),
        average_spend=("spend", "mean"),
        total_spend=("spend", "sum"),
    )

    for arm in ("Mens E-Mail", "Womens E-Mail", "No E-Mail"):
        assert int(sql_overview.loc[arm, "assigned_customers"]) == int(
            py_overview.loc[arm, "assigned_customers"]
        )
        assert np.isclose(
            sql_overview.loc[arm, "visit_rate"],
            py_overview.loc[arm, "visit_rate"],
            atol=1e-10,
        )
        assert np.isclose(
            sql_overview.loc[arm, "conversion_rate"],
            py_overview.loc[arm, "conversion_rate"],
            atol=1e-10,
        )
        assert np.isclose(
            sql_overview.loc[arm, "average_spend"],
            py_overview.loc[arm, "average_spend"],
            atol=1e-10,
        )
        assert np.isclose(
            sql_overview.loc[arm, "total_spend"],
            py_overview.loc[arm, "total_spend"],
            atol=1e-6,
        )


def test_sql_treatment_effect_mart_matches_python_lift(built_test_db: Path) -> None:
    raw_df = load_raw_hillstrom()
    sql_te = query_df(
        "SELECT * FROM marts.mart_treatment_effect",
        db_path=built_test_db,
    ).set_index("contrast_id")

    means = raw_df.groupby("segment")[["visit", "conversion", "spend"]].mean()
    expected_mens_spend_lift = means.loc["Mens E-Mail", "spend"] - means.loc["No E-Mail", "spend"]
    expected_womens_spend_lift = (
        means.loc["Womens E-Mail", "spend"] - means.loc["No E-Mail", "spend"]
    )

    assert np.isclose(
        sql_te.loc["mens_vs_control", "spend_absolute_lift"],
        expected_mens_spend_lift,
        atol=1e-10,
    )
    assert np.isclose(
        sql_te.loc["womens_vs_control", "spend_absolute_lift"],
        expected_womens_spend_lift,
        atol=1e-10,
    )
