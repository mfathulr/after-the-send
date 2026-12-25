"""Core Intention-to-Treat (ITT) treatment effect estimation for After the Send."""

from __future__ import annotations

from dataclasses import asdict, dataclass

import numpy as np
import pandas as pd
from scipy import stats
from statsmodels.stats.proportion import proportion_confint, proportions_ztest

from after_the_send.analytics.inference import holm_bonferroni_adjust


@dataclass(frozen=True)
class TreatmentEffectResult:
    """Standardized statistical output for a single treatment-vs-control contrast."""

    contrast_id: str
    contrast_tier: str
    treatment_arm: str
    control_arm: str
    outcome: str
    n_treatment: int
    n_control: int
    treatment_metric: float
    control_metric: float
    absolute_lift: float
    relative_lift: float
    ci_lower_95: float
    ci_upper_95: float
    statistic: float
    p_value: float
    effect_size: float
    method: str


def estimate_proportion_effect(
    treatment: np.ndarray,
    control: np.ndarray,
    contrast_id: str,
    contrast_tier: str,
    treatment_arm: str,
    control_arm: str,
    outcome: str,
    alpha: float = 0.05,
) -> TreatmentEffectResult:
    """Estimate lift for binary outcomes using two-proportion z-test and 95% CI."""
    t_arr = np.asarray(treatment, dtype=float)
    c_arr = np.asarray(control, dtype=float)
    n_t = int(len(t_arr))
    n_c = int(len(c_arr))
    k_t = int(t_arr.sum())
    k_c = int(c_arr.sum())

    p_t = k_t / n_t
    p_c = k_c / n_c
    abs_lift = p_t - p_c
    rel_lift = abs_lift / p_c if p_c > 0 else np.nan

    z_stat, p_val = proportions_ztest([k_t, k_c], [n_t, n_c], alternative="two-sided")
    se_diff = float(np.sqrt((p_t * (1.0 - p_t) / n_t) + (p_c * (1.0 - p_c) / n_c)))
    z_crit = float(stats.norm.ppf(1.0 - alpha / 2.0))
    ci_low = abs_lift - z_crit * se_diff
    ci_high = abs_lift + z_crit * se_diff

    # Cohen's h for proportion effect size
    cohens_h = float(2.0 * np.arcsin(np.sqrt(p_t)) - 2.0 * np.arcsin(np.sqrt(p_c)))

    return TreatmentEffectResult(
        contrast_id=contrast_id,
        contrast_tier=contrast_tier,
        treatment_arm=treatment_arm,
        control_arm=control_arm,
        outcome=outcome,
        n_treatment=n_t,
        n_control=n_c,
        treatment_metric=float(p_t),
        control_metric=float(p_c),
        absolute_lift=float(abs_lift),
        relative_lift=float(rel_lift),
        ci_lower_95=float(ci_low),
        ci_upper_95=float(ci_high),
        statistic=float(z_stat),
        p_value=float(p_val),
        effect_size=cohens_h,
        method="two_proportion_z_test",
    )


def wilson_arm_intervals(
    df: pd.DataFrame,
    outcome: str,
    arm_col: str = "treatment_arm",
    alpha: float = 0.05,
) -> pd.DataFrame:
    """Compute Wilson 95% confidence intervals for each arm's binary rate."""
    rows = []
    for arm, grp in df.groupby(arm_col):
        n = int(len(grp))
        k = int(grp[outcome].sum())
        low, high = proportion_confint(count=k, nobs=n, alpha=alpha, method="wilson")
        rows.append(
            {
                "treatment_arm": arm,
                "outcome": outcome,
                "n": n,
                "events": k,
                "rate": k / n,
                "wilson_ci_lower_95": float(low),
                "wilson_ci_upper_95": float(high),
            }
        )
    order = {"Mens E-Mail": 0, "Womens E-Mail": 1, "No E-Mail": 2}
    res = pd.DataFrame(rows)
    res["_sort"] = res["treatment_arm"].map(lambda x: order.get(x, 99))
    return res.sort_values("_sort").drop(columns="_sort").reset_index(drop=True)


def estimate_continuous_effect(
    treatment: np.ndarray,
    control: np.ndarray,
    contrast_id: str,
    contrast_tier: str,
    treatment_arm: str,
    control_arm: str,
    outcome: str,
    alpha: float = 0.05,
) -> TreatmentEffectResult:
    """Estimate ATE for continuous outcomes (spend) using Welch's t-test and 95% CI."""
    t_arr = np.asarray(treatment, dtype=float)
    c_arr = np.asarray(control, dtype=float)
    n_t = int(len(t_arr))
    n_c = int(len(c_arr))

    mean_t = float(t_arr.mean())
    mean_c = float(c_arr.mean())
    var_t = float(t_arr.var(ddof=1))
    var_c = float(c_arr.var(ddof=1))

    abs_lift = mean_t - mean_c
    rel_lift = abs_lift / mean_c if mean_c > 0 else np.nan

    t_stat, p_val = stats.ttest_ind(t_arr, c_arr, equal_var=False)
    se_diff = float(np.sqrt((var_t / n_t) + (var_c / n_c)))

    # Welch-Satterthwaite degrees of freedom
    num = ((var_t / n_t) + (var_c / n_c)) ** 2
    den = ((var_t / n_t) ** 2) / (n_t - 1) + ((var_c / n_c) ** 2) / (n_c - 1)
    df_welch = float(num / den) if den > 0 else float(n_t + n_c - 2)
    t_crit = float(stats.t.ppf(1.0 - alpha / 2.0, df=df_welch))
    ci_low = abs_lift - t_crit * se_diff
    ci_high = abs_lift + t_crit * se_diff

    pooled_sd = float(np.sqrt(((n_t - 1) * var_t + (n_c - 1) * var_c) / (n_t + n_c - 2)))
    cohens_d = abs_lift / pooled_sd if pooled_sd > 0 else 0.0

    return TreatmentEffectResult(
        contrast_id=contrast_id,
        contrast_tier=contrast_tier,
        treatment_arm=treatment_arm,
        control_arm=control_arm,
        outcome=outcome,
        n_treatment=n_t,
        n_control=n_c,
        treatment_metric=mean_t,
        control_metric=mean_c,
        absolute_lift=float(abs_lift),
        relative_lift=float(rel_lift),
        ci_lower_95=float(ci_low),
        ci_upper_95=float(ci_high),
        statistic=float(t_stat),
        p_value=float(p_val),
        effect_size=float(cohens_d),
        method="welch_t_test",
    )


def run_primary_experiment_analysis(
    df: pd.DataFrame,
    arm_col: str = "treatment_arm",
    alpha: float = 0.05,
) -> pd.DataFrame:
    """Run ITT inference for all 3 planned contrasts across visit, conversion, and spend."""
    contrasts = (
        ("mens_vs_control", "primary", "Mens E-Mail", "No E-Mail"),
        ("womens_vs_control", "primary", "Womens E-Mail", "No E-Mail"),
        ("mens_vs_womens", "secondary", "Mens E-Mail", "Womens E-Mail"),
    )

    records: list[dict[str, object]] = []
    for contrast_id, tier, treat_arm, ctrl_arm in contrasts:
        t_df = df[df[arm_col] == treat_arm]
        c_df = df[df[arm_col] == ctrl_arm]

        for binary_col in ("visit", "conversion"):
            res = estimate_proportion_effect(
                treatment=t_df[binary_col].to_numpy(),
                control=c_df[binary_col].to_numpy(),
                contrast_id=contrast_id,
                contrast_tier=tier,
                treatment_arm=treat_arm,
                control_arm=ctrl_arm,
                outcome=binary_col,
                alpha=alpha,
            )
            records.append(asdict(res))

        spend_res = estimate_continuous_effect(
            treatment=t_df["spend"].to_numpy(),
            control=c_df["spend"].to_numpy(),
            contrast_id=contrast_id,
            contrast_tier=tier,
            treatment_arm=treat_arm,
            control_arm=ctrl_arm,
            outcome="spend",
            alpha=alpha,
        )
        records.append(asdict(spend_res))

    results_df = pd.DataFrame(records)
    results_df["p_value_holm_primary"] = np.nan

    # Apply Holm-Bonferroni within each outcome across the 2 planned primary contrasts
    for outcome in ("spend", "conversion", "visit"):
        mask = (results_df["outcome"] == outcome) & (results_df["contrast_tier"] == "primary")
        results_df.loc[mask, "p_value_holm_primary"] = holm_bonferroni_adjust(
            results_df.loc[mask, "p_value"].to_numpy()
        )

    results_df["statistically_significant_05"] = np.where(
        results_df["contrast_tier"] == "primary",
        results_df["p_value_holm_primary"] < alpha,
        results_df["p_value"] < alpha,
    )
    return results_df
