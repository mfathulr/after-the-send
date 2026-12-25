"""Heterogeneous Treatment Effects (HTE), interaction tests, and uplift modeling (Phase 06)."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd
import statsmodels.formula.api as smf
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklift.metrics import qini_auc_score, uplift_auc_score
from sklift.models import SoloModel, TwoModels

from after_the_send.analytics.experiment import (
    estimate_continuous_effect,
    estimate_proportion_effect,
)
from after_the_send.analytics.inference import benjamini_hochberg_adjust

SEGMENT_DIMENSIONS = (
    "recency_bucket",
    "history_tier",
    "customer_tenure",
    "prior_category_preference",
    "channel",
    "zip_code",
)

BASELINE_NUMERIC_FEATURES = ("recency", "history", "mens", "womens", "newbie")
BASELINE_CATEGORICAL_FEATURES = ("channel", "zip_code")


def estimate_segment_effects(
    df: pd.DataFrame,
    treatment_arm: str = "Mens E-Mail",
    control_arm: str = "No E-Mail",
    dimensions: tuple[str, ...] = SEGMENT_DIMENSIONS,
    arm_col: str = "treatment_arm",
) -> pd.DataFrame:
    """Estimate stratified spend and conversion lift across pre-treatment segments."""
    rows = []
    sub_df = df[df[arm_col].isin([treatment_arm, control_arm])]

    for dim in dimensions:
        for seg_val, grp in sub_df.groupby(dim):
            t_grp = grp[grp[arm_col] == treatment_arm]
            c_grp = grp[grp[arm_col] == control_arm]
            if len(t_grp) < 10 or len(c_grp) < 10:
                continue

            spend_res = estimate_continuous_effect(
                treatment=t_grp["spend"].to_numpy(),
                control=c_grp["spend"].to_numpy(),
                contrast_id=f"{dim}:{seg_val}",
                contrast_tier="exploratory",
                treatment_arm=treatment_arm,
                control_arm=control_arm,
                outcome="spend",
            )
            conv_res = estimate_proportion_effect(
                treatment=t_grp["conversion"].to_numpy(),
                control=c_grp["conversion"].to_numpy(),
                contrast_id=f"{dim}:{seg_val}",
                contrast_tier="exploratory",
                treatment_arm=treatment_arm,
                control_arm=control_arm,
                outcome="conversion",
            )
            rows.append(
                {
                    "segment_dimension": dim,
                    "segment_value": str(seg_val),
                    "treatment_arm": treatment_arm,
                    "n_treatment": spend_res.n_treatment,
                    "n_control": spend_res.n_control,
                    "conversion_lift": conv_res.absolute_lift,
                    "conversion_p_value": conv_res.p_value,
                    "spend_ate": spend_res.absolute_lift,
                    "spend_ci_lower_95": spend_res.ci_lower_95,
                    "spend_ci_upper_95": spend_res.ci_upper_95,
                    "spend_p_value": spend_res.p_value,
                }
            )

    res_df = pd.DataFrame(rows)
    if not res_df.empty:
        res_df["spend_p_value_bh"] = benjamini_hochberg_adjust(
            res_df["spend_p_value"].to_numpy()
        )
        res_df["conversion_p_value_bh"] = benjamini_hochberg_adjust(
            res_df["conversion_p_value"].to_numpy()
        )
    return res_df


def test_treatment_interactions(
    df: pd.DataFrame,
    treatment_arm: str = "Mens E-Mail",
    control_arm: str = "No E-Mail",
    outcome_col: str = "spend",
    dimensions: tuple[str, ...] = SEGMENT_DIMENSIONS,
    arm_col: str = "treatment_arm",
) -> pd.DataFrame:
    """Run formal HC3-robust Wald tests for treatment-by-segment interactions (H05)."""
    sub_df = df[df[arm_col].isin([treatment_arm, control_arm])].copy()
    sub_df["treated"] = (sub_df[arm_col] == treatment_arm).astype(int)

    rows = []
    for dim in dimensions:
        formula = f"{outcome_col} ~ treated * C({dim})"
        fit = smf.ols(formula=formula, data=sub_df).fit(cov_type="HC3")
        interaction_terms = [name for name in fit.params.index if "treated:C(" in name]
        if not interaction_terms:
            continue

        # Joint Wald test across all interaction terms for this dimension
        r_matrix = np.zeros((len(interaction_terms), len(fit.params)))
        for row_idx, term in enumerate(interaction_terms):
            col_idx = list(fit.params.index).index(term)
            r_matrix[row_idx, col_idx] = 1.0
        wald = fit.wald_test(r_matrix, scalar=True)
        rows.append(
            {
                "treatment_arm": treatment_arm,
                "outcome": outcome_col,
                "segment_dimension": dim,
                "n_interaction_terms": len(interaction_terms),
                "wald_statistic": float(wald.statistic),
                "p_value": float(wald.pvalue),
            }
        )

    out_df = pd.DataFrame(rows)
    if not out_df.empty:
        out_df["p_value_bh"] = benjamini_hochberg_adjust(out_df["p_value"].to_numpy())
        out_df["heterogeneity_detected_05"] = out_df["p_value_bh"] < 0.05
    return out_df


def prepare_baseline_features(df: pd.DataFrame) -> pd.DataFrame:
    """Build strictly pre-treatment feature matrix (zero post-treatment leakage)."""
    base = df[list(BASELINE_NUMERIC_FEATURES) + list(BASELINE_CATEGORICAL_FEATURES)].copy()
    encoded = pd.get_dummies(base, columns=list(BASELINE_CATEGORICAL_FEATURES), drop_first=False)
    return encoded.astype(float)


@dataclass(frozen=True)
class UpliftEvaluationResult:
    """Out-of-sample evaluation metrics and predictions for S-Learner and T-Learner."""

    treatment_arm: str
    n_train: int
    n_test: int
    metrics_table: pd.DataFrame
    test_scored_df: pd.DataFrame


def fit_evaluate_uplift_models(
    df: pd.DataFrame,
    treatment_arm: str = "Mens E-Mail",
    control_arm: str = "No E-Mail",
    arm_col: str = "treatment_arm",
    test_size: float = 0.30,
    seed: int = 42,
) -> UpliftEvaluationResult:
    """Train S-Learner & T-Learner on baseline features and evaluate out-of-sample Qini/AUUC."""
    sub_df = df[df[arm_col].isin([treatment_arm, control_arm])].reset_index(drop=True)
    x_all = prepare_baseline_features(sub_df)
    t_all = (sub_df[arm_col] == treatment_arm).astype(int)
    y_conv = sub_df["conversion"].astype(int)
    y_spend = sub_df["spend"].astype(float)

    strat_key = t_all.astype(str) + "_" + y_conv.astype(str)
    x_train, x_test, t_train, t_test, y_train, y_test, spend_train, spend_test = train_test_split(
        x_all,
        t_all,
        y_conv,
        y_spend,
        test_size=test_size,
        random_state=seed,
        stratify=strat_key,
    )

    s_learner = SoloModel(
        estimator=RandomForestClassifier(
            n_estimators=120,
            max_depth=6,
            min_samples_leaf=50,
            random_state=seed,
            n_jobs=-1,
        )
    )
    s_learner.fit(x_train, y_train, t_train)
    s_uplift = np.asarray(s_learner.predict(x_test), dtype=float)

    t_learner = TwoModels(
        estimator_trmnt=RandomForestClassifier(
            n_estimators=120,
            max_depth=6,
            min_samples_leaf=50,
            random_state=seed,
            n_jobs=-1,
        ),
        estimator_ctrl=RandomForestClassifier(
            n_estimators=120,
            max_depth=6,
            min_samples_leaf=50,
            random_state=seed + 1,
            n_jobs=-1,
        ),
        method="vanilla",
    )
    t_learner.fit(x_train, y_train, t_train)
    t_uplift = np.asarray(t_learner.predict(x_test), dtype=float)

    # Spend T-Learner regression (exploratory)
    reg_trmnt = RandomForestRegressor(
        n_estimators=100,
        max_depth=5,
        min_samples_leaf=80,
        random_state=seed,
        n_jobs=-1,
    )
    reg_ctrl = RandomForestRegressor(
        n_estimators=100,
        max_depth=5,
        min_samples_leaf=80,
        random_state=seed + 1,
        n_jobs=-1,
    )
    reg_trmnt.fit(x_train[t_train == 1], spend_train[t_train == 1])
    reg_ctrl.fit(x_train[t_train == 0], spend_train[t_train == 0])
    spend_uplift = reg_trmnt.predict(x_test) - reg_ctrl.predict(x_test)

    metrics_table = pd.DataFrame(
        [
            {
                "model": "S-Learner (Conversion)",
                "qini_auc": float(qini_auc_score(y_test, s_uplift, t_test)),
                "auuc": float(uplift_auc_score(y_test, s_uplift, t_test)),
            },
            {
                "model": "T-Learner (Conversion)",
                "qini_auc": float(qini_auc_score(y_test, t_uplift, t_test)),
                "auuc": float(uplift_auc_score(y_test, t_uplift, t_test)),
            },
            {
                "model": "T-Learner (Spend, ranked on Conversion Qini)",
                "qini_auc": float(qini_auc_score(y_test, spend_uplift, t_test)),
                "auuc": float(uplift_auc_score(y_test, spend_uplift, t_test)),
            },
        ]
    )

    test_scored = pd.DataFrame(
        {
            "treated": t_test.to_numpy(),
            "conversion": y_test.to_numpy(),
            "spend": spend_test.to_numpy(),
            "uplift_s_conv": s_uplift,
            "uplift_t_conv": t_uplift,
            "uplift_t_spend": spend_uplift,
        }
    )

    return UpliftEvaluationResult(
        treatment_arm=treatment_arm,
        n_train=int(len(x_train)),
        n_test=int(len(x_test)),
        metrics_table=metrics_table,
        test_scored_df=test_scored,
    )


def evaluate_targeting_policy(
    test_scored_df: pd.DataFrame,
    score_col: str = "uplift_t_conv",
    target_shares: tuple[float, ...] = (0.20, 0.40, 0.60, 0.80, 1.00),
) -> pd.DataFrame:
    """Simulate top-k% targeting policies on held-out test data vs 100% blanket send."""
    ranked = test_scored_df.sort_values(score_col, ascending=False).reset_index(drop=True)
    n_total = len(ranked)
    rows = []

    for share in target_shares:
        k = max(1, int(round(n_total * share)))
        top_df = ranked.iloc[:k]
        t_sub = top_df[top_df["treated"] == 1]
        c_sub = top_df[top_df["treated"] == 0]

        conv_lift = float(t_sub["conversion"].mean() - c_sub["conversion"].mean())
        spend_lift = float(t_sub["spend"].mean() - c_sub["spend"].mean())
        rows.append(
            {
                "target_share": share,
                "customers_targeted_in_test": k,
                "observed_conversion_lift": conv_lift,
                "observed_spend_ate": spend_lift,
                "estimated_incremental_spend_per_100k": 100_000 * share * spend_lift,
            }
        )

    return pd.DataFrame(rows)
