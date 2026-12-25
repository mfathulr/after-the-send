"""Analytical modules for After the Send."""

from after_the_send.analytics.bootstrap import BootstrapResult, bootstrap_mean_difference
from after_the_send.analytics.descriptive import (
    summarize_customer_profile,
    summarize_outcomes_by_arm,
    summarize_spend_outliers,
)
from after_the_send.analytics.economics import (
    EconomicImpactResult,
    evaluate_economic_scenario,
    run_economic_scenarios,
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
from after_the_send.analytics.uplift import (
    UpliftEvaluationResult,
    estimate_segment_effects,
    evaluate_targeting_policy,
    fit_evaluate_uplift_models,
    prepare_baseline_features,
    test_treatment_interactions,
)

__all__ = [
    "BootstrapResult",
    "EconomicImpactResult",
    "RandomizationInferenceResult",
    "TreatmentEffectResult",
    "UpliftEvaluationResult",
    "benjamini_hochberg_adjust",
    "bootstrap_mean_difference",
    "covariate_adjusted_ols",
    "estimate_continuous_effect",
    "estimate_proportion_effect",
    "estimate_segment_effects",
    "evaluate_economic_scenario",
    "evaluate_targeting_policy",
    "fit_evaluate_uplift_models",
    "holm_bonferroni_adjust",
    "prepare_baseline_features",
    "randomization_inference_test",
    "run_economic_scenarios",
    "run_primary_experiment_analysis",
    "summarize_customer_profile",
    "summarize_outcomes_by_arm",
    "summarize_spend_outliers",
    "test_treatment_interactions",
    "wilson_arm_intervals",
]
