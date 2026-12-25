"""Experimental validity checks: SRM, baseline covariate balance (SMD), and reporting."""

from __future__ import annotations

import json
import logging
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from scipy import stats

from after_the_send.config import ProjectSettings, load_settings
from after_the_send.validation.schema import validate_hillstrom_schema

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class SRMResult:
    """Outcome of a Sample Ratio Mismatch (SRM) chi-square goodness-of-fit test."""

    observed_counts: dict[str, int]
    expected_counts: dict[str, float]
    observed_proportions: dict[str, float]
    chi2_statistic: float
    p_value: float
    alpha: float
    is_valid: bool
    status: str


@dataclass(frozen=True)
class BaselineBalanceResult:
    """Standardized Mean Difference (SMD) for a single baseline covariate and contrast."""

    contrast: str
    covariate: str
    treatment_mean: float
    control_mean: float
    smd: float
    abs_smd: float
    threshold: float
    is_balanced: bool


@dataclass(frozen=True)
class ValidationReport:
    """Aggregated Phase 02 data quality and experimental validity report."""

    row_count: int
    expected_row_count: int
    unique_customers: int
    missing_values_total: int
    schema_valid: bool
    srm: SRMResult
    baseline_balance: list[BaselineBalanceResult]
    max_abs_smd: float
    all_covariates_balanced: bool
    overall_status: str

    def to_dict(self) -> dict[str, Any]:
        """Serialize the validation report to a JSON-compatible dictionary."""
        return {
            "row_count": self.row_count,
            "expected_row_count": self.expected_row_count,
            "unique_customers": self.unique_customers,
            "missing_values_total": self.missing_values_total,
            "schema_valid": self.schema_valid,
            "srm": asdict(self.srm),
            "baseline_balance": [asdict(item) for item in self.baseline_balance],
            "max_abs_smd": self.max_abs_smd,
            "all_covariates_balanced": self.all_covariates_balanced,
            "overall_status": self.overall_status,
        }


def check_sample_ratio_mismatch(
    df: pd.DataFrame,
    treatment_col: str = "segment",
    expected_allocation: dict[str, float] | None = None,
    alpha: float = 0.01,
) -> SRMResult:
    """Run a chi-square goodness-of-fit test to detect Sample Ratio Mismatch (SRM)."""
    allocation = expected_allocation or {
        "Mens E-Mail": 1.0 / 3.0,
        "Womens E-Mail": 1.0 / 3.0,
        "No E-Mail": 1.0 / 3.0,
    }
    total_alloc = sum(allocation.values())
    normalized_alloc = {arm: weight / total_alloc for arm, weight in allocation.items()}

    counts = df[treatment_col].value_counts()
    total_n = int(len(df))

    observed_counts = {arm: int(counts.get(arm, 0)) for arm in normalized_alloc}
    expected_counts = {arm: float(total_n * prop) for arm, prop in normalized_alloc.items()}
    observed_proportions = {
        arm: (observed_counts[arm] / total_n if total_n > 0 else 0.0)
        for arm in normalized_alloc
    }

    obs_vec = np.array([observed_counts[arm] for arm in normalized_alloc], dtype=float)
    exp_vec = np.array([expected_counts[arm] for arm in normalized_alloc], dtype=float)

    chi2_stat, p_val = stats.chisquare(f_obs=obs_vec, f_exp=exp_vec)
    is_valid = bool(p_val >= alpha)
    status = "PASS" if is_valid else "EXPERIMENT_VALIDITY_WARNING"

    if not is_valid:
        logger.warning(
            "SRM detected (chi2=%.4f, p=%.6f < alpha=%.4f). Investigate randomization!",
            chi2_stat,
            p_val,
            alpha,
        )

    return SRMResult(
        observed_counts=observed_counts,
        expected_counts=expected_counts,
        observed_proportions=observed_proportions,
        chi2_statistic=float(chi2_stat),
        p_value=float(p_val),
        alpha=float(alpha),
        is_valid=is_valid,
        status=status,
    )


def _compute_smd(treatment_values: pd.Series, control_values: pd.Series) -> float:
    """Compute Standardized Mean Difference (SMD) between treatment and control arrays."""
    t_mean = float(treatment_values.mean())
    c_mean = float(control_values.mean())
    t_var = float(treatment_values.var(ddof=1))
    c_var = float(control_values.var(ddof=1))
    pooled_sd = float(np.sqrt((t_var + c_var) / 2.0))
    if pooled_sd == 0.0:
        return 0.0
    return (t_mean - c_mean) / pooled_sd


def check_baseline_balance(
    df: pd.DataFrame,
    treatment_col: str = "segment",
    control_arm: str = "No E-Mail",
    treatment_arms: tuple[str, ...] = ("Mens E-Mail", "Womens E-Mail"),
    threshold: float = 0.10,
) -> list[BaselineBalanceResult]:
    """Compute Standardized Mean Differences (SMD) across pre-treatment covariates."""
    design = pd.DataFrame(
        {
            treatment_col: df[treatment_col],
            "recency": df["recency"].astype(float),
            "history": df["history"].astype(float),
            "mens": df["mens"].astype(float),
            "womens": df["womens"].astype(float),
            "newbie": df["newbie"].astype(float),
            "channel_web": (df["channel"] == "Web").astype(float),
            "channel_phone": (df["channel"] == "Phone").astype(float),
            "channel_multichannel": (df["channel"] == "Multichannel").astype(float),
            "zip_urban": (df["zip_code"] == "Urban").astype(float),
            "zip_surburban": (df["zip_code"] == "Surburban").astype(float),
            "zip_rural": (df["zip_code"] == "Rural").astype(float),
        }
    )

    covariates = [col for col in design.columns if col != treatment_col]
    control_df = design[design[treatment_col] == control_arm]
    results: list[BaselineBalanceResult] = []

    for arm in treatment_arms:
        treat_df = design[design[treatment_col] == arm]
        contrast_label = f"{arm} vs {control_arm}"
        for cov in covariates:
            t_vals = treat_df[cov]
            c_vals = control_df[cov]
            smd = _compute_smd(t_vals, c_vals)
            abs_smd = abs(smd)
            results.append(
                BaselineBalanceResult(
                    contrast=contrast_label,
                    covariate=cov,
                    treatment_mean=float(t_vals.mean()),
                    control_mean=float(c_vals.mean()),
                    smd=float(smd),
                    abs_smd=float(abs_smd),
                    threshold=float(threshold),
                    is_balanced=bool(abs_smd < threshold),
                )
            )

    return results


def run_full_validation(
    df: pd.DataFrame,
    settings: ProjectSettings | None = None,
) -> ValidationReport:
    """Execute schema validation, SRM test, and baseline covariate balance checks."""
    resolved = settings or load_settings()
    exp_cfg = resolved.experiment["experiment"]
    expected_rows = int(resolved.data_sources["hillstrom"]["expected_rows"])

    validated_df = validate_hillstrom_schema(df)

    srm_result = check_sample_ratio_mismatch(
        validated_df,
        treatment_col=exp_cfg["treatment_column"],
        expected_allocation=exp_cfg["expected_allocation"],
        alpha=float(exp_cfg["srm_alpha"]),
    )

    balance_results = check_baseline_balance(
        validated_df,
        treatment_col=exp_cfg["treatment_column"],
        control_arm=exp_cfg["control_arm"],
        treatment_arms=tuple(exp_cfg["treatment_arms"]),
        threshold=float(exp_cfg["smd_threshold"]),
    )

    max_abs_smd = max((item.abs_smd for item in balance_results), default=0.0)
    all_balanced = all(item.is_balanced for item in balance_results)
    missing_total = int(validated_df.isna().sum().sum())
    unique_customers = int(validated_df["customer_id"].nunique())

    row_count_ok = len(validated_df) == expected_rows
    overall_ok = (
        row_count_ok
        and unique_customers == len(validated_df)
        and missing_total == 0
        and srm_result.is_valid
        and all_balanced
    )
    overall_status = "PASS" if overall_ok else "WARNING"

    logger.info(
        "Validation finished: status=%s | rows=%d | SRM p=%.4f | max|SMD|=%.4f",
        overall_status,
        len(validated_df),
        srm_result.p_value,
        max_abs_smd,
    )

    return ValidationReport(
        row_count=int(len(validated_df)),
        expected_row_count=expected_rows,
        unique_customers=unique_customers,
        missing_values_total=missing_total,
        schema_valid=True,
        srm=srm_result,
        baseline_balance=balance_results,
        max_abs_smd=float(max_abs_smd),
        all_covariates_balanced=all_balanced,
        overall_status=overall_status,
    )


def format_validation_markdown(report: ValidationReport) -> str:
    """Render a human-readable Markdown report from a ValidationReport."""
    lines = [
        "# Data Quality & Experimental Validity Report",
        "",
        f"- **Overall Status:** `{report.overall_status}`",
        f"- **Row Count:** {report.row_count:,} (Expected: {report.expected_row_count:,})",
        f"- **Unique Customers:** {report.unique_customers:,}",
        f"- **Missing Values (Total):** {report.missing_values_total}",
        f"- **Schema & Business Rules Valid:** `{report.schema_valid}`",
        "",
        "## 1. Sample Ratio Mismatch (SRM) Check",
        "",
        f"- **Status:** `{report.srm.status}`",
        f"- **Chi-square Statistic:** `{report.srm.chi2_statistic:.4f}`",
        f"- **P-value:** `{report.srm.p_value:.6f}` (Threshold alpha = `{report.srm.alpha}`)",
        "",
        "| Treatment Arm | Observed Count | Expected Count | Observed Share |",
        "| ------------- | -------------- | -------------- | -------------- |",
    ]
    for arm, obs_count in report.srm.observed_counts.items():
        exp_count = report.srm.expected_counts[arm]
        obs_share = report.srm.observed_proportions[arm]
        lines.append(
            f"| {arm} | {obs_count:,} | {exp_count:,.1f} | {obs_share:.4%} |"
        )

    lines.extend(
        [
            "",
            "## 2. Baseline Covariate Balance (SMD)",
            "",
            f"- **Max |SMD|:** `{report.max_abs_smd:.4f}`",
            f"- **All Covariates Balanced (< 0.10):** `{report.all_covariates_balanced}`",
            "",
            "| Contrast | Covariate | Treatment Mean | Control Mean | SMD | |SMD| | Balanced |",
            "| -------- | --------- | -------------- | ------------ | --- | ----- | -------- |",
        ]
    )
    for item in report.baseline_balance:
        lines.append(
            f"| {item.contrast} | `{item.covariate}` | {item.treatment_mean:.4f} "
            f"| {item.control_mean:.4f} | {item.smd:+.4f} | {item.abs_smd:.4f} "
            f"| `{item.is_balanced}` |"
        )

    return "\n".join(lines) + "\n"


def write_validation_report(
    report: ValidationReport,
    output_dir: Path,
) -> tuple[Path, Path]:
    """Write JSON and Markdown validation reports to output_dir."""
    output_dir.mkdir(parents=True, exist_ok=True)
    json_path = output_dir / "data_quality_report.json"
    md_path = output_dir / "data_quality_report.md"

    json_path.write_text(json.dumps(report.to_dict(), indent=2), encoding="utf-8")
    md_path.write_text(format_validation_markdown(report), encoding="utf-8")
    return json_path, md_path
