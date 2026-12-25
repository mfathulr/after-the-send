"""Analytical modules for After the Send."""

from after_the_send.analytics.bootstrap import BootstrapResult, bootstrap_mean_difference
from after_the_send.analytics.descriptive import (
    summarize_customer_profile,
    summarize_outcomes_by_arm,
    summarize_spend_outliers,
)
from after_the_send.analytics.experiment import (
    TreatmentEffectResult,
    estimate_continuous_effect,
    estimate_proportion_effect,
    run_primary_experiment_analysis,
    wilson_arm_intervals,
)
from after_the_send.analytics.inference import (
    RandomizationInferenceResult,
    benjamini_hochberg_adjust,
    covariate_adjusted_ols,
    holm_bonferroni_adjust,
    randomization_inference_test,
)

__all__ = [
    "BootstrapResult",
    "RandomizationInferenceResult",
    "TreatmentEffectResult",
    "benjamini_hochberg_adjust",
    "bootstrap_mean_difference",
    "covariate_adjusted_ols",
    "estimate_continuous_effect",
    "estimate_proportion_effect",
    "holm_bonferroni_adjust",
    "randomization_inference_test",
    "run_primary_experiment_analysis",
    "summarize_customer_profile",
    "summarize_outcomes_by_arm",
    "summarize_spend_outliers",
    "wilson_arm_intervals",
]
