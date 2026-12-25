"""Data quality and experimental validity tests for Phase 02."""

from __future__ import annotations

import pandas as pd
import pandera.errors
import pytest

from after_the_send.config import load_settings
from after_the_send.ingestion import ingest_hillstrom_dataset, load_raw_hillstrom
from after_the_send.validation import (
    check_baseline_balance,
    check_sample_ratio_mismatch,
    run_full_validation,
    validate_hillstrom_schema,
)


@pytest.fixture(scope="module")
def raw_hillstrom_df() -> pd.DataFrame:
    """Ensure the Hillstrom dataset is ingested locally and return it."""
    settings = load_settings()
    ingest_hillstrom_dataset(settings=settings, force=False)
    return load_raw_hillstrom(settings=settings)


def test_dataset_has_64000_unique_customers(raw_hillstrom_df: pd.DataFrame) -> None:
    assert len(raw_hillstrom_df) == 64000
    assert raw_hillstrom_df["customer_id"].is_unique


def test_treatment_arms_and_outcome_domains(raw_hillstrom_df: pd.DataFrame) -> None:
    valid_arms = {"Mens E-Mail", "Womens E-Mail", "No E-Mail"}
    assert set(raw_hillstrom_df["segment"].unique()) == valid_arms
    assert set(raw_hillstrom_df["visit"].unique()).issubset({0, 1})
    assert set(raw_hillstrom_df["conversion"].unique()).issubset({0, 1})
    assert (raw_hillstrom_df["spend"] >= 0).all()
    assert (raw_hillstrom_df["conversion"] <= raw_hillstrom_df["visit"]).all()


def test_pandera_schema_rejects_invalid_conversion_without_visit(
    raw_hillstrom_df: pd.DataFrame,
) -> None:
    corrupted = raw_hillstrom_df.head(50).copy()
    corrupted.loc[corrupted.index[0], "visit"] = 0
    corrupted.loc[corrupted.index[0], "conversion"] = 1
    with pytest.raises(pandera.errors.SchemaErrors):
        validate_hillstrom_schema(corrupted)


def test_srm_passes_on_real_dataset(raw_hillstrom_df: pd.DataFrame) -> None:
    srm = check_sample_ratio_mismatch(raw_hillstrom_df)
    assert srm.is_valid is True
    assert srm.status == "PASS"
    assert srm.p_value > 0.01


def test_srm_warns_on_intentionally_imbalanced_data() -> None:
    skewed_df = pd.DataFrame(
        {
            "segment": (
                ["Mens E-Mail"] * 2500
                + ["Womens E-Mail"] * 2000
                + ["No E-Mail"] * 1500
            )
        }
    )
    srm = check_sample_ratio_mismatch(skewed_df, alpha=0.01)
    assert srm.is_valid is False
    assert srm.status == "EXPERIMENT_VALIDITY_WARNING"
    assert srm.p_value < 0.01


def test_baseline_balance_and_full_validation_pass(raw_hillstrom_df: pd.DataFrame) -> None:
    balance = check_baseline_balance(raw_hillstrom_df)
    assert len(balance) > 0
    assert all(item.is_balanced for item in balance)

    report = run_full_validation(raw_hillstrom_df)
    assert report.overall_status == "PASS"
    assert report.max_abs_smd < 0.10
