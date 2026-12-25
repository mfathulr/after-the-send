"""Unit tests for Phase 04 descriptive analytics helpers."""

import pandas as pd

from after_the_send.analytics.descriptive import (
    summarize_customer_profile,
    summarize_outcomes_by_arm,
    summarize_spend_outliers,
)


def _sample_df() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "treatment_arm": ["Mens E-Mail", "Mens E-Mail", "No E-Mail", "No E-Mail"],
            "recency": [2, 8, 3, 10],
            "history": [100.0, 300.0, 120.0, 250.0],
            "mens": [1, 1, 0, 1],
            "womens": [0, 1, 1, 0],
            "newbie": [0, 1, 1, 0],
            "visit": [1, 0, 1, 0],
            "conversion": [1, 0, 1, 0],
            "spend": [300.0, 0.0, 100.0, 0.0],
        }
    )


def test_summarize_customer_profile_returns_expected_rows() -> None:
    summary = summarize_customer_profile(_sample_df())
    assert list(summary.index) == ["recency", "history", "mens", "womens", "newbie"]
    assert int(summary.loc["recency", "count"]) == 4


def test_summarize_outcomes_by_arm_computes_itt_average_spend() -> None:
    outcomes = summarize_outcomes_by_arm(_sample_df()).set_index("treatment_arm")
    assert outcomes.loc["Mens E-Mail", "average_spend"] == 150.0
    assert outcomes.loc["Mens E-Mail", "buyer_mean_spend_diagnostic"] == 300.0
    assert outcomes.loc["No E-Mail", "average_spend"] == 50.0


def test_summarize_spend_outliers_counts_high_buyers() -> None:
    outliers = summarize_spend_outliers(_sample_df(), high_spend_threshold=250.0).set_index(
        "treatment_arm"
    )
    assert int(outliers.loc["Mens E-Mail", "buyers_above_threshold"]) == 1
    assert int(outliers.loc["No E-Mail", "buyers_above_threshold"]) == 0
