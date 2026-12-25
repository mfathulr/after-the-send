"""Statistical unit tests verifying ATE, bootstrap reproducibility, and Holm-Bonferroni."""

from __future__ import annotations

import numpy as np
import pandas as pd

from after_the_send.analytics.bootstrap import bootstrap_mean_difference
from after_the_send.analytics.experiment import (
    estimate_continuous_effect,
    estimate_proportion_effect,
)
from after_the_send.analytics.inference import (
    benjamini_hochberg_adjust,
    covariate_adjusted_ols,
    holm_bonferroni_adjust,
    randomization_inference_test,
)


def test_continuous_and_proportion_ate_on_known_synthetic_data() -> None:
    treat_spend = np.array([10.0, 20.0, 30.0, 40.0])  # mean = 25.0
    ctrl_spend = np.array([5.0, 10.0, 15.0, 10.0])  # mean = 10.0
    res = estimate_continuous_effect(
        treatment=treat_spend,
        control=ctrl_spend,
        contrast_id="synth",
        contrast_tier="primary",
        treatment_arm="T",
        control_arm="C",
        outcome="spend",
    )
    assert np.isclose(res.absolute_lift, 15.0)
    assert np.isclose(res.relative_lift, 1.5)
    assert res.ci_lower_95 < res.absolute_lift < res.ci_upper_95

    treat_conv = np.array([1] * 20 + [0] * 80)  # 0.20
    ctrl_conv = np.array([1] * 10 + [0] * 90)  # 0.10
    p_res = estimate_proportion_effect(
        treatment=treat_conv,
        control=ctrl_conv,
        contrast_id="synth_p",
        contrast_tier="primary",
        treatment_arm="T",
        control_arm="C",
        outcome="conversion",
    )
    assert np.isclose(p_res.absolute_lift, 0.10)
    assert np.isclose(p_res.relative_lift, 1.0)
    assert p_res.p_value < 0.05


def test_bootstrap_is_reproducible_with_fixed_seed() -> None:
    rng = np.random.default_rng(123)
    t_arr = rng.exponential(scale=2.0, size=200)
    c_arr = rng.exponential(scale=1.0, size=200)

    r1 = bootstrap_mean_difference(t_arr, c_arr, n_iterations=500, seed=42)
    r2 = bootstrap_mean_difference(t_arr, c_arr, n_iterations=500, seed=42)
    assert r1 == r2
    assert r1.ci_lower < r1.observed_diff < r1.ci_upper


def test_holm_bonferroni_matches_exact_manual_calculation() -> None:
    raw_p = [0.01, 0.04, 0.20]
    adjusted = holm_bonferroni_adjust(raw_p)
    # Expected step-down: 0.01*3=0.03, 0.04*2=0.08, 0.20*1=0.20
    assert np.allclose(adjusted, [0.03, 0.08, 0.20])

    bh = benjamini_hochberg_adjust(raw_p)
    assert np.all(bh >= raw_p)
    assert np.all(bh <= 1.0)


def test_randomization_inference_reproducible_and_detects_clear_shift() -> None:
    t_arr = np.array([10.0, 12.0, 11.0, 13.0, 14.0, 15.0])
    c_arr = np.array([1.0, 2.0, 1.5, 2.5, 1.0, 2.0])
    ri1 = randomization_inference_test(t_arr, c_arr, n_permutations=400, seed=42)
    ri2 = randomization_inference_test(t_arr, c_arr, n_permutations=400, seed=42)
    assert ri1 == ri2
    assert ri1.p_value < 0.05


def test_covariate_adjusted_ols_runs_cleanly() -> None:
    rng = np.random.default_rng(7)
    n = 300
    arms = np.repeat(["Mens E-Mail", "Womens E-Mail", "No E-Mail"], n // 3)
    history = rng.uniform(50, 500, size=n)
    spend = (
        0.01 * history
        + np.where(arms == "Mens E-Mail", 2.0, 0.0)
        + np.where(arms == "Womens E-Mail", 1.0, 0.0)
        + rng.normal(0, 1.0, size=n)
    )
    df = pd.DataFrame(
        {
            "treatment_arm": arms,
            "recency": rng.integers(1, 13, size=n),
            "history": history,
            "mens": rng.integers(0, 2, size=n),
            "womens": rng.integers(0, 2, size=n),
            "newbie": rng.integers(0, 2, size=n),
            "channel": rng.choice(["Web", "Phone", "Multichannel"], size=n),
            "zip_code": rng.choice(["Urban", "Suburban", "Rural"], size=n),
            "spend": spend,
        }
    )
    out = covariate_adjusted_ols(df)
    assert len(out) == 2
    assert out["adjusted_ate"].notna().all()
