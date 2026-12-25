"""Statistical inference utilities: multiple testing, permutation tests, and adjusted OLS."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from statsmodels.stats.multitest import multipletests


def holm_bonferroni_adjust(p_values: list[float] | np.ndarray) -> np.ndarray:
    """Apply Holm-Bonferroni step-down p-value adjustment."""
    arr = np.asarray(p_values, dtype=float)
    if arr.size == 0:
        return arr
    _, adjusted, _, _ = multipletests(arr, method="holm")
    return np.asarray(adjusted, dtype=float)


def benjamini_hochberg_adjust(p_values: list[float] | np.ndarray) -> np.ndarray:
    """Apply Benjamini-Hochberg FDR p-value adjustment for exploratory tests."""
    arr = np.asarray(p_values, dtype=float)
    if arr.size == 0:
        return arr
    _, adjusted, _, _ = multipletests(arr, method="fdr_bh")
    return np.asarray(adjusted, dtype=float)


@dataclass(frozen=True)
class RandomizationInferenceResult:
    """Result of a two-sided permutation (randomization inference) test."""

    observed_diff: float
    p_value: float
    n_permutations: int
    seed: int


def randomization_inference_test(
    treatment: np.ndarray,
    control: np.ndarray,
    n_permutations: int = 5000,
    seed: int = 42,
    return_distribution: bool = False,
) -> RandomizationInferenceResult | tuple[RandomizationInferenceResult, np.ndarray]:
    """Run a sharp-null permutation test for difference in means."""
    t_arr = np.asarray(treatment, dtype=float)
    c_arr = np.asarray(control, dtype=float)
    n_t = len(t_arr)
    n_c = len(c_arr)
    if n_t == 0 or n_c == 0:
        raise ValueError("Treatment and control arrays must be non-empty.")

    observed_diff = float(t_arr.mean() - c_arr.mean())
    pooled = np.concatenate([t_arr, c_arr])
    total_sum = float(pooled.sum())

    rng = np.random.default_rng(seed)
    null_diffs = np.empty(n_permutations, dtype=float)
    for i in range(n_permutations):
        perm = rng.permutation(pooled)
        t_sum = float(perm[:n_t].sum())
        c_sum = total_sum - t_sum
        null_diffs[i] = (t_sum / n_t) - (c_sum / n_c)

    # Exact +1 smoothing avoids reporting p = 0.0 under finite permutations
    extreme_count = int(np.sum(np.abs(null_diffs) >= abs(observed_diff)))
    p_value = float((extreme_count + 1) / (n_permutations + 1))

    result = RandomizationInferenceResult(
        observed_diff=observed_diff,
        p_value=p_value,
        n_permutations=int(n_permutations),
        seed=int(seed),
    )
    if return_distribution:
        return result, null_diffs
    return result


def covariate_adjusted_ols(
    df: pd.DataFrame,
    outcome_col: str = "spend",
    arm_col: str = "treatment_arm",
    control_arm: str = "No E-Mail",
) -> pd.DataFrame:
    """Fit HC3-robust OLS with pre-treatment covariates as an ITT sensitivity check."""
    model_df = df.copy()
    model_df["is_mens_email"] = (model_df[arm_col] == "Mens E-Mail").astype(int)
    model_df["is_womens_email"] = (model_df[arm_col] == "Womens E-Mail").astype(int)

    formula = (
        f"{outcome_col} ~ is_mens_email + is_womens_email "
        "+ recency + history + mens + womens + newbie + C(channel) + C(zip_code)"
    )
    fit = smf.ols(formula=formula, data=model_df).fit(cov_type="HC3")

    rows = []
    for term, label in (
        ("is_mens_email", f"Mens E-Mail vs {control_arm}"),
        ("is_womens_email", f"Womens E-Mail vs {control_arm}"),
    ):
        ci_low, ci_high = fit.conf_int().loc[term]
        rows.append(
            {
                "contrast": label,
                "outcome": outcome_col,
                "adjusted_ate": float(fit.params[term]),
                "robust_se": float(fit.bse[term]),
                "ci_lower_95": float(ci_low),
                "ci_upper_95": float(ci_high),
                "p_value": float(fit.pvalues[term]),
                "r_squared": float(fit.rsquared),
            }
        )
    return pd.DataFrame(rows)
