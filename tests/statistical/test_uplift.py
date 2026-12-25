"""Unit tests for Phase 06 HTE, interaction tests, and uplift modeling."""

from __future__ import annotations

import numpy as np
import pandas as pd

from after_the_send.analytics.uplift import (
    estimate_segment_effects,
    evaluate_targeting_policy,
    fit_evaluate_uplift_models,
    prepare_baseline_features,
)
from after_the_send.analytics.uplift import test_treatment_interactions as run_interaction_tests


def _synthetic_hte_df(n: int = 800) -> pd.DataFrame:
    rng = np.random.default_rng(42)
    arms = rng.choice(["Mens E-Mail", "No E-Mail"], size=n)
    tenure = rng.choice(["Newbie", "Existing"], size=n)
    treated = (arms == "Mens E-Mail").astype(int)
    is_existing = (tenure == "Existing").astype(int)

    # Strong positive interaction for Existing customers
    prob = np.clip(0.05 + 0.02 * treated + 0.18 * treated * is_existing, 0.01, 0.95)
    conv = rng.binomial(1, prob)
    spend = conv * rng.uniform(50.0, 150.0, size=n)

    return pd.DataFrame(
        {
            "treatment_arm": arms,
            "recency": rng.integers(1, 13, size=n),
            "recency_bucket": rng.choice(["Recent (1-3m)", "Inactive (10-12m)"], size=n),
            "history": rng.uniform(30.0, 600.0, size=n),
            "history_tier": rng.choice(["Low (<$100)", "High ($350+)"], size=n),
            "mens": rng.integers(0, 2, size=n),
            "womens": rng.integers(0, 2, size=n),
            "prior_category_preference": rng.choice(["Mens Only", "Womens Only"], size=n),
            "newbie": (1 - is_existing),
            "customer_tenure": tenure,
            "channel": rng.choice(["Web", "Phone", "Multichannel"], size=n),
            "zip_code": rng.choice(["Urban", "Suburban", "Rural"], size=n),
            "visit": conv,
            "conversion": conv,
            "spend": spend,
        }
    )


def test_prepare_baseline_features_excludes_post_treatment_columns() -> None:
    df = _synthetic_hte_df(60)
    feats = prepare_baseline_features(df)
    for forbidden in ("visit", "conversion", "spend", "treatment_arm"):
        assert forbidden not in feats.columns


def test_interaction_test_detects_synthetic_heterogeneity() -> None:
    df = _synthetic_hte_df(800)
    inter = run_interaction_tests(df, dimensions=("customer_tenure",))
    assert len(inter) == 1
    assert inter.loc[0, "p_value"] < 0.05


def test_segment_effects_and_uplift_pipeline_run_cleanly() -> None:
    df = _synthetic_hte_df(600)
    seg = estimate_segment_effects(df, dimensions=("customer_tenure", "channel"))
    assert not seg.empty
    assert "spend_p_value_bh" in seg.columns

    uplift_res = fit_evaluate_uplift_models(df, seed=42)
    assert uplift_res.n_train > 0 and uplift_res.n_test > 0
    assert len(uplift_res.metrics_table) == 3

    policy = evaluate_targeting_policy(uplift_res.test_scored_df)
    assert list(policy["target_share"]) == [0.2, 0.4, 0.6, 0.8, 1.0]
