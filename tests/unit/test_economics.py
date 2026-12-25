"""Unit tests for Phase 08 economic scenario calculations."""

import numpy as np
import pytest

from after_the_send.analytics.economics import evaluate_economic_scenario


def test_evaluate_economic_scenario_exact_formulas() -> None:
    res = evaluate_economic_scenario(
        scenario_name="base_case",
        contrast_id="mens_vs_control",
        treatment_arm="Mens E-Mail",
        spend_ate=0.80,
        target_audience=100_000,
        email_cost_per_customer=0.01,
        contribution_margin=0.35,
    )
    assert res.is_assumption_driven is True
    assert np.isclose(res.campaign_cost, 1000.0)
    assert np.isclose(res.incremental_revenue, 80_000.0)
    assert np.isclose(res.incremental_contribution, 28_000.0)
    assert np.isclose(res.incremental_profit, 27_000.0)
    assert np.isclose(res.incremental_roi, 27.0)
    assert np.isclose(res.break_even_email_cost, 0.28)


def test_evaluate_economic_scenario_rejects_invalid_inputs() -> None:
    with pytest.raises(ValueError):
        evaluate_economic_scenario("bad", "c", "T", 0.5, 0, 0.01, 0.35)
    with pytest.raises(ValueError):
        evaluate_economic_scenario("bad", "c", "T", 0.5, 1000, -0.01, 0.35)
    with pytest.raises(ValueError):
        evaluate_economic_scenario("bad", "c", "T", 0.5, 1000, 0.01, 1.5)
