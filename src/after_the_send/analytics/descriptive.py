"""Descriptive statistics helpers for exploratory data analysis (Phase 04)."""

from __future__ import annotations

import pandas as pd


def summarize_customer_profile(df: pd.DataFrame) -> pd.DataFrame:
    """Summarize numeric baseline customer characteristics."""
    numeric_cols = ["recency", "history", "mens", "womens", "newbie"]
    summary = df[numeric_cols].agg(["count", "mean", "std", "min", "median", "max"]).T
    summary["count"] = summary["count"].astype(int)
    return summary


def summarize_outcomes_by_arm(
    df: pd.DataFrame,
    arm_col: str = "treatment_arm",
) -> pd.DataFrame:
    """Compute descriptive ITT outcome metrics and buyer-only diagnostic spend by arm."""
    rows = []
    for arm, grp in df.groupby(arm_col):
        n_customers = int(len(grp))
        n_visits = int(grp["visit"].sum())
        n_conversions = int(grp["conversion"].sum())
        total_spend = float(grp["spend"].sum())
        buyers = grp[grp["conversion"] == 1]["spend"]
        rows.append(
            {
                "treatment_arm": arm,
                "assigned_customers": n_customers,
                "visit_rate": n_visits / n_customers,
                "conversion_rate": n_conversions / n_customers,
                "zero_spend_share": float((grp["spend"] == 0).mean()),
                "average_spend": total_spend / n_customers,
                "total_spend": total_spend,
                "buyer_mean_spend_diagnostic": float(buyers.mean()) if len(buyers) > 0 else 0.0,
                "buyer_median_spend_diagnostic": float(buyers.median()) if len(buyers) > 0 else 0.0,
                "max_spend": float(grp["spend"].max()),
            }
        )
    order = {"Mens E-Mail": 0, "Womens E-Mail": 1, "No E-Mail": 2}
    result = pd.DataFrame(rows)
    result["_sort"] = result["treatment_arm"].map(lambda x: order.get(x, 99))
    return result.sort_values("_sort").drop(columns="_sort").reset_index(drop=True)


def summarize_spend_outliers(
    df: pd.DataFrame,
    arm_col: str = "treatment_arm",
    high_spend_threshold: float = 250.0,
) -> pd.DataFrame:
    """Profile right-tail spend behavior among buyers without dropping outliers."""
    buyers = df[df["spend"] > 0]
    rows = []
    for arm, grp in buyers.groupby(arm_col):
        rows.append(
            {
                "treatment_arm": arm,
                "n_buyers": int(len(grp)),
                "p50_buyer_spend": float(grp["spend"].quantile(0.50)),
                "p90_buyer_spend": float(grp["spend"].quantile(0.90)),
                "p95_buyer_spend": float(grp["spend"].quantile(0.95)),
                "p99_buyer_spend": float(grp["spend"].quantile(0.99)),
                "max_spend": float(grp["spend"].max()),
                "buyers_above_threshold": int((grp["spend"] >= high_spend_threshold).sum()),
                "share_spend_from_high_buyers": float(
                    grp.loc[grp["spend"] >= high_spend_threshold, "spend"].sum()
                    / grp["spend"].sum()
                ),
            }
        )
    order = {"Mens E-Mail": 0, "Womens E-Mail": 1, "No E-Mail": 2}
    result = pd.DataFrame(rows)
    result["_sort"] = result["treatment_arm"].map(lambda x: order.get(x, 99))
    return result.sort_values("_sort").drop(columns="_sort").reset_index(drop=True)
