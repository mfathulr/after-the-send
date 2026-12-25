"""Scenario-based economic impact modeling (explicit business assumptions)."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any

import pandas as pd

from after_the_send.config import ProjectSettings, load_settings


@dataclass(frozen=True)
class EconomicImpactResult:
    """Projected economic impact under explicit cost and margin assumptions."""

    scenario_name: str
    contrast_id: str
    treatment_arm: str
    is_assumption_driven: bool
    target_audience: int
    email_cost_per_customer: float
    contribution_margin: float
    spend_ate: float
    campaign_cost: float
    incremental_revenue: float
    incremental_contribution: float
    incremental_profit: float
    incremental_roi: float
    break_even_email_cost: float


def evaluate_economic_scenario(
    scenario_name: str,
    contrast_id: str,
    treatment_arm: str,
    spend_ate: float,
    target_audience: int,
    email_cost_per_customer: float,
    contribution_margin: float,
) -> EconomicImpactResult:
    """Compute incremental revenue, contribution, profit, ROI, and break-even email cost."""
    if target_audience <= 0:
        raise ValueError("target_audience must be positive.")
    if email_cost_per_customer < 0:
        raise ValueError("email_cost_per_customer cannot be negative.")
    if not (0.0 <= contribution_margin <= 1.0):
        raise ValueError("contribution_margin must be between 0 and 1.")

    campaign_cost = float(target_audience * email_cost_per_customer)
    incremental_revenue = float(target_audience * spend_ate)
    incremental_contribution = float(incremental_revenue * contribution_margin)
    incremental_profit = float(incremental_contribution - campaign_cost)
    incremental_roi = float(incremental_profit / campaign_cost) if campaign_cost > 0 else 0.0
    break_even_email_cost = float(spend_ate * contribution_margin)

    return EconomicImpactResult(
        scenario_name=scenario_name,
        contrast_id=contrast_id,
        treatment_arm=treatment_arm,
        is_assumption_driven=True,
        target_audience=int(target_audience),
        email_cost_per_customer=float(email_cost_per_customer),
        contribution_margin=float(contribution_margin),
        spend_ate=float(spend_ate),
        campaign_cost=campaign_cost,
        incremental_revenue=incremental_revenue,
        incremental_contribution=incremental_contribution,
        incremental_profit=incremental_profit,
        incremental_roi=incremental_roi,
        break_even_email_cost=break_even_email_cost,
    )


def run_economic_scenarios(
    inference_df: pd.DataFrame,
    settings: ProjectSettings | None = None,
) -> pd.DataFrame:
    """Evaluate all YAML-configured economic scenarios for primary spend contrasts."""
    resolved = settings or load_settings()
    scenarios: list[dict[str, Any]] = resolved.economic_assumptions["scenarios"]

    primary_spend = inference_df[
        (inference_df["outcome"] == "spend") & (inference_df["contrast_tier"] == "primary")
    ]

    rows = []
    for scenario in scenarios:
        for _, row in primary_spend.iterrows():
            res = evaluate_economic_scenario(
                scenario_name=str(scenario["name"]),
                contrast_id=str(row["contrast_id"]),
                treatment_arm=str(row["treatment_arm"]),
                spend_ate=float(row["absolute_lift"]),
                target_audience=int(scenario["target_audience"]),
                email_cost_per_customer=float(scenario["email_cost_per_customer"]),
                contribution_margin=float(scenario["contribution_margin"]),
            )
            rows.append(asdict(res))

    return pd.DataFrame(rows)
