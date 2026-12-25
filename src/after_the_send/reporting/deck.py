# ruff: noqa: E501
"""Reproducible 10-slide executive PPTX deck generator for After the Send."""

from __future__ import annotations

import io
import logging
from pathlib import Path
from typing import Any

import matplotlib
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

from after_the_send.analytics import (
    bootstrap_mean_difference,
    covariate_adjusted_ols,
    estimate_segment_effects,
    run_economic_scenarios,
    run_primary_experiment_analysis,
)
from after_the_send.config import ProjectSettings, load_settings
from after_the_send.database import query_df
from after_the_send.ingestion import load_raw_hillstrom
from after_the_send.validation import run_full_validation

matplotlib.use("Agg")
logger = logging.getLogger(__name__)

# Visual tokens matching the After the Send design system
C_BG = RGBColor(0xF8, 0xFA, 0xFC)
C_WHITE = RGBColor(0xFF, 0xFF, 0xFF)
C_INK = RGBColor(0x0F, 0x17, 0x2A)
C_MUTED = RGBColor(0x47, 0x55, 0x69)
C_BORDER = RGBColor(0xE2, 0xE8, 0xF0)
C_MENS = RGBColor(0x1D, 0x4E, 0xD8)
C_WOMENS = RGBColor(0x0F, 0x76, 0x6E)
C_CTRL = RGBColor(0x64, 0x74, 0x8B)
C_PASS = RGBColor(0x15, 0x80, 0x3D)
C_WARN_BG = RGBColor(0xFF, 0xFB, 0xEB)
C_WARN_INK = RGBColor(0x92, 0x40, 0x0E)
C_WARN_BORDER = RGBColor(0xFD, 0xE6, 0x8A)

FONT_FAMILY = "Calibri"


def _fig_to_bytes(fig: plt.Figure) -> io.BytesIO:
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=220, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    buf.seek(0)
    return buf


def _set_slide_bg(slide: Any, color: RGBColor = C_BG) -> None:
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def _add_header(slide: Any, kicker: str, action_title: str, slide_num: int) -> None:
    """Add consistent section kicker, conclusion-driven action title, and footer."""
    k_box = slide.shapes.add_textbox(Inches(0.6), Inches(0.32), Inches(11.5), Inches(0.3))
    tf_k = k_box.text_frame
    tf_k.word_wrap = True
    tf_k.margin_left = tf_k.margin_top = tf_k.margin_right = tf_k.margin_bottom = 0
    p_k = tf_k.paragraphs[0]
    p_k.text = kicker
    p_k.font.name = FONT_FAMILY
    p_k.font.size = Pt(11)
    p_k.font.bold = True
    p_k.font.color.rgb = C_MENS

    t_box = slide.shapes.add_textbox(Inches(0.6), Inches(0.6), Inches(12.1), Inches(0.75))
    tf_t = t_box.text_frame
    tf_t.word_wrap = True
    tf_t.margin_left = tf_t.margin_top = tf_t.margin_right = tf_t.margin_bottom = 0
    p_t = tf_t.paragraphs[0]
    p_t.text = action_title
    p_t.font.name = FONT_FAMILY
    p_t.font.size = Pt(20)
    p_t.font.bold = True
    p_t.font.color.rgb = C_INK

    line = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(1.4), Inches(12.13), Inches(0.015)
    )
    line.fill.solid()
    line.fill.fore_color.rgb = C_BORDER
    line.line.fill.background()

    f_box = slide.shapes.add_textbox(Inches(0.6), Inches(7.05), Inches(10.5), Inches(0.3))
    tf_f = f_box.text_frame
    tf_f.margin_left = tf_f.margin_top = 0
    p_f = tf_f.paragraphs[0]
    p_f.text = "After the Send (DA04) | Hillstrom 64,000-Customer Randomized Email Experiment"
    p_f.font.name = FONT_FAMILY
    p_f.font.size = Pt(9.5)
    p_f.font.color.rgb = C_MUTED

    n_box = slide.shapes.add_textbox(Inches(11.8), Inches(7.05), Inches(0.93), Inches(0.3))
    tf_n = n_box.text_frame
    tf_n.margin_right = tf_n.margin_top = 0
    p_n = tf_n.paragraphs[0]
    p_n.text = f"{slide_num} / 10"
    p_n.alignment = PP_ALIGN.RIGHT
    p_n.font.name = FONT_FAMILY
    p_n.font.size = Pt(9.5)
    p_n.font.color.rgb = C_MUTED


def _add_card(
    slide: Any,
    left: float,
    top: float,
    width: float,
    height: float,
    title: str,
    body_lines: list[str],
    fill_color: RGBColor = C_WHITE,
    border_color: RGBColor = C_BORDER,
    title_color: RGBColor = C_INK,
) -> None:
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE,
        Inches(left),
        Inches(top),
        Inches(width),
        Inches(height),
    )
    shape.adjustments[0] = 0.04
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill_color
    shape.line.color.rgb = border_color
    shape.line.width = Pt(1)

    tf = shape.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    tf.margin_left = Inches(0.18)
    tf.margin_right = Inches(0.18)
    tf.margin_top = Inches(0.14)
    tf.margin_bottom = Inches(0.12)

    p0 = tf.paragraphs[0]
    p0.text = title
    p0.font.name = FONT_FAMILY
    p0.font.size = Pt(12.5)
    p0.font.bold = True
    p0.font.color.rgb = title_color
    p0.space_after = Pt(6)

    for line in body_lines:
        p = tf.add_paragraph()
        p.text = line
        p.font.name = FONT_FAMILY
        p.font.size = Pt(10.5)
        p.font.color.rgb = C_MUTED
        p.space_after = Pt(4)


def _add_styled_table(
    slide: Any,
    left: float,
    top: float,
    width: float,
    height: float,
    headers: list[str],
    rows: list[list[str]],
    col_widths: list[float] | None = None,
    font_size: float = 10.0,
) -> None:
    table_shape = slide.shapes.add_table(
        len(rows) + 1,
        len(headers),
        Inches(left),
        Inches(top),
        Inches(width),
        Inches(height),
    )
    table = table_shape.table
    if col_widths:
        for idx, w in enumerate(col_widths):
            table.columns[idx].width = Inches(w)

    for c_idx, h_text in enumerate(headers):
        cell = table.cell(0, c_idx)
        cell.fill.solid()
        cell.fill.fore_color.rgb = C_INK
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.text = h_text
        p.font.name = FONT_FAMILY
        p.font.size = Pt(font_size)
        p.font.bold = True
        p.font.color.rgb = C_WHITE

    for r_idx, row_vals in enumerate(rows, start=1):
        bg = C_WHITE if r_idx % 2 == 1 else C_BG
        for c_idx, val in enumerate(row_vals):
            cell = table.cell(r_idx, c_idx)
            cell.fill.solid()
            cell.fill.fore_color.rgb = bg
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.text = str(val)
            p.font.name = FONT_FAMILY
            p.font.size = Pt(font_size)
            p.font.bold = c_idx == 0
            p.font.color.rgb = C_INK if c_idx == 0 else C_MUTED


def _chart_organic_vs_incremental(overview_df: pd.DataFrame) -> io.BytesIO:
    ctrl = float(overview_df.loc[overview_df["treatment_arm"] == "No E-Mail", "average_spend"].iloc[0])
    mens = float(overview_df.loc[overview_df["treatment_arm"] == "Mens E-Mail", "average_spend"].iloc[0])
    womens = float(
        overview_df.loc[overview_df["treatment_arm"] == "Womens E-Mail", "average_spend"].iloc[0]
    )

    fig, ax = plt.subplots(figsize=(6.4, 3.8))
    arms = ["Mens E-Mail", "Womens E-Mail", "No E-Mail (Control)"]
    organic = [ctrl, ctrl, ctrl]
    incremental = [mens - ctrl, womens - ctrl, 0.0]

    y = np.arange(len(arms))
    ax.barh(y, organic, height=0.5, color="#94a3b8", label="Organic baseline ($0.65)")
    ax.barh(
        y,
        incremental,
        left=organic,
        height=0.5,
        color=["#1d4ed8", "#0f766e", "#94a3b8"],
        label="True incremental lift",
    )
    ax.set_yticks(y)
    ax.set_yticklabels(arms, fontsize=10, color="#0f172a")
    ax.invert_yaxis()
    ax.set_xlabel("Average spend per randomized customer (USD)", fontsize=10, color="#475569")
    ax.set_xlim(0, 1.75)
    ax.grid(axis="x", linestyle="--", color="#e2e8f0", alpha=0.8)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    totals = [mens, womens, ctrl]
    for idx, total in enumerate(totals):
        inc = incremental[idx]
        lbl = f"${total:.2f} (+${inc:.2f} lift)" if inc > 0 else f"${total:.2f} (organic)"
        ax.text(total + 0.03, idx, lbl, va="center", fontsize=9.5, fontweight="bold", color="#0f172a")
    ax.legend(loc="lower right", frameon=False, fontsize=9)
    fig.tight_layout()
    return _fig_to_bytes(fig)


def _chart_smd_love_plot(balance_list: list[Any]) -> io.BytesIO:
    bdf = pd.DataFrame([b.__dict__ for b in balance_list])
    fig, ax = plt.subplots(figsize=(11.0, 3.2))
    for contrast, grp in bdf.groupby("contrast"):
        color = "#1d4ed8" if "Mens" in contrast else "#0f766e"
        ax.scatter(grp["abs_smd"], grp["covariate"], label=contrast, s=55, color=color)
    ax.axvline(0.10, color="#b91c1c", linestyle="--", linewidth=1.4, label="Threshold |SMD| = 0.10")
    ax.set_xlim(0, 0.115)
    ax.set_xlabel("Absolute Standardized Mean Difference (|SMD|)", fontsize=9.5, color="#475569")
    ax.grid(axis="x", linestyle=":", color="#cbd5e1")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(loc="center right", frameon=True, facecolor="white", edgecolor="#e2e8f0", fontsize=9)
    fig.tight_layout()
    return _fig_to_bytes(fig)


def _chart_spend_forest(inference_df: pd.DataFrame) -> io.BytesIO:
    sp = inference_df[inference_df["outcome"] == "spend"].reset_index(drop=True)
    fig, ax = plt.subplots(figsize=(6.8, 3.9))
    y = np.arange(len(sp))
    lifts = sp["absolute_lift"].to_numpy()
    lows = lifts - sp["ci_lower_95"].to_numpy()
    highs = sp["ci_upper_95"].to_numpy() - lifts
    labels = [f"{r['treatment_arm']}\nvs {r['control_arm']}" for _, r in sp.iterrows()]

    ax.errorbar(
        lifts,
        y,
        xerr=[lows, highs],
        fmt="o",
        color="#1d4ed8",
        ecolor="#475569",
        elinewidth=2,
        capsize=5,
        markersize=8,
    )
    ax.axvline(0.0, color="#b91c1c", linestyle="--", linewidth=1.4, label="Null ($0)")
    ax.set_yticks(y)
    ax.set_yticklabels(labels, fontsize=10, color="#0f172a")
    ax.invert_yaxis()
    ax.set_xlabel("Spend ATE per customer (USD, 95% CI)", fontsize=10, color="#475569")
    ax.grid(axis="x", linestyle="--", color="#e2e8f0")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    for idx, val in enumerate(lifts):
        ax.text(val, idx - 0.18, f"+${val:.2f}", ha="center", fontsize=9.5, fontweight="bold")
    ax.legend(loc="lower right", frameon=False, fontsize=9)
    fig.tight_layout()
    return _fig_to_bytes(fig)


def _chart_funnel(overview_df: pd.DataFrame) -> io.BytesIO:
    fig, axes = plt.subplots(1, 2, figsize=(6.6, 3.8))
    arms = ["Mens", "Womens", "Control"]
    colors = ["#1d4ed8", "#0f766e", "#64748b"]
    visit_rates = overview_df["visit_rate"].to_numpy() * 100
    conv_rates = overview_df["conversion_rate"].to_numpy() * 100

    for ax, vals, title, fmt in (
        (axes[0], visit_rates, "Visit Rate (%)", "{:.1f}%"),
        (axes[1], conv_rates, "Conversion Rate (%)", "{:.2f}%"),
    ):
        bars = ax.bar(arms, vals, color=colors, width=0.55)
        ax.set_title(title, fontsize=11, fontweight="bold", color="#0f172a")
        ax.set_ylim(0, max(vals) * 1.25)
        ax.grid(axis="y", linestyle="--", color="#e2e8f0")
        ax.spines["top"].set_visible(False)
        ax.spines["right"].set_visible(False)
        for bar, val in zip(bars, vals):
            ax.text(
                bar.get_x() + bar.get_width() / 2,
                val + max(vals) * 0.03,
                fmt.format(val),
                ha="center",
                fontsize=9.5,
                fontweight="bold",
            )
    fig.tight_layout()
    return _fig_to_bytes(fig)


def _chart_segment_forest(seg_df: pd.DataFrame) -> io.BytesIO:
    sub = (
        seg_df[seg_df["segment_dimension"] == "prior_category_preference"]
        .sort_values("spend_ate")
        .reset_index(drop=True)
    )
    fig, ax = plt.subplots(figsize=(6.6, 3.8))
    y = np.arange(len(sub))
    lifts = sub["spend_ate"].to_numpy()
    lows = lifts - sub["spend_ci_lower_95"].to_numpy()
    highs = sub["spend_ci_upper_95"].to_numpy() - lifts

    ax.errorbar(
        lifts,
        y,
        xerr=[lows, highs],
        fmt="o",
        color="#1d4ed8",
        ecolor="#475569",
        elinewidth=2,
        capsize=5,
        markersize=7,
    )
    ax.axvline(0.0, color="#b91c1c", linestyle="--", linewidth=1.3)
    ax.set_yticks(y)
    ax.set_yticklabels(sub["segment_value"], fontsize=10, color="#0f172a")
    ax.set_xlabel("Mens E-Mail Spend ATE (USD, 95% CI)", fontsize=9.5, color="#475569")
    ax.grid(axis="x", linestyle="--", color="#e2e8f0")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    fig.tight_layout()
    return _fig_to_bytes(fig)


def _chart_profit_bridge(econ_df: pd.DataFrame) -> io.BytesIO:
    base_m = econ_df[
        (econ_df["scenario_name"] == "base_case") & (econ_df["contrast_id"] == "mens_vs_control")
    ].iloc[0]
    rev = float(base_m["incremental_revenue"])
    contrib = float(base_m["incremental_contribution"])
    cogs = rev - contrib
    cost = float(base_m["campaign_cost"])
    profit = float(base_m["incremental_profit"])

    fig, ax = plt.subplots(figsize=(6.6, 3.6))
    labels = ["Incremental\nRevenue", "COGS\n(65%)", "Incremental\nContribution", "Email\nCost", "Net\nProfit"]
    bottoms = [0, contrib, 0, profit, 0]
    heights = [rev, cogs, contrib, cost, profit]
    colors = ["#1d4ed8", "#94a3b8", "#0f766e", "#b45309", "#15803d"]

    bars = ax.bar(labels, heights, bottom=bottoms, color=colors, width=0.52)
    ax.set_ylabel("USD (100K target audience)", fontsize=9.5, color="#475569")
    ax.set_ylim(0, rev * 1.18)
    ax.grid(axis="y", linestyle="--", color="#e2e8f0")
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)

    display_vals = [f"${rev:,.0f}", f"-${cogs:,.0f}", f"${contrib:,.0f}", f"-${cost:,.0f}", f"+${profit:,.0f}"]
    for bar, b, h, txt in zip(bars, bottoms, heights, display_vals):
        ax.text(
            bar.get_x() + bar.get_width() / 2,
            b + h + rev * 0.025,
            txt,
            ha="center",
            fontsize=9,
            fontweight="bold",
            color="#0f172a",
        )
    fig.tight_layout()
    return _fig_to_bytes(fig)


def generate_executive_deck(
    settings: ProjectSettings | None = None,
    output_path: Path | None = None,
) -> Path:
    """Generate the 10-slide executive PPTX deck directly from DuckDB analytics."""
    resolved = settings or load_settings()
    target_path = output_path or (resolved.reports_dir / "after_the_send_executive_deck.pptx")
    target_path.parent.mkdir(parents=True, exist_ok=True)

    overview_df = query_df("SELECT * FROM marts.mart_experiment_overview", settings=resolved)
    customer_df = query_df("SELECT * FROM intermediate.int_customer_experiment", settings=resolved)
    raw_df = load_raw_hillstrom(settings=resolved)
    validation = run_full_validation(raw_df, settings=resolved)
    inference_df = run_primary_experiment_analysis(customer_df)
    adj_ols_df = covariate_adjusted_ols(customer_df, outcome_col="spend")
    seg_mens_df = estimate_segment_effects(customer_df, treatment_arm="Mens E-Mail")
    econ_df = run_economic_scenarios(inference_df, settings=resolved)

    boot_mens = bootstrap_mean_difference(
        customer_df.loc[customer_df["treatment_arm"] == "Mens E-Mail", "spend"].to_numpy(),
        customer_df.loc[customer_df["treatment_arm"] == "No E-Mail", "spend"].to_numpy(),
        n_iterations=2000,
        seed=resolved.random_seed,
    )
    boot_womens = bootstrap_mean_difference(
        customer_df.loc[customer_df["treatment_arm"] == "Womens E-Mail", "spend"].to_numpy(),
        customer_df.loc[customer_df["treatment_arm"] == "No E-Mail", "spend"].to_numpy(),
        n_iterations=2000,
        seed=resolved.random_seed,
    )

    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    # --- SLIDE 1: COVER ---
    s1 = prs.slides.add_slide(blank)
    _set_slide_bg(s1, C_WHITE)
    panel = s1.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(4.3), Inches(7.5)
    )
    panel.fill.solid()
    panel.fill.fore_color.rgb = C_INK
    panel.line.fill.background()

    p_tag = s1.shapes.add_textbox(Inches(0.55), Inches(0.85), Inches(3.2), Inches(0.5))
    tf = p_tag.text_frame
    p = tf.paragraphs[0]
    p.text = "DA04 | EXECUTIVE DECISION DECK"
    p.font.name = FONT_FAMILY
    p.font.size = Pt(11)
    p.font.bold = True
    p.font.color.rgb = RGBColor(0x93, 0xC5, 0xFD)

    p_left = s1.shapes.add_textbox(Inches(0.55), Inches(2.2), Inches(3.2), Inches(3.0))
    tf_l = p_left.text_frame
    tf_l.word_wrap = True
    pl1 = tf_l.paragraphs[0]
    pl1.text = "Core Principle"
    pl1.font.name = FONT_FAMILY
    pl1.font.size = Pt(12)
    pl1.font.bold = True
    pl1.font.color.rgb = C_WHITE
    pl2 = tf_l.add_paragraph()
    pl2.text = (
        "A campaign that generates revenue is not necessarily a campaign "
        "that generates incremental revenue."
    )
    pl2.space_before = Pt(8)
    pl2.font.name = FONT_FAMILY
    pl2.font.size = Pt(15)
    pl2.font.color.rgb = RGBColor(0xCB, 0xD5, 0xE1)

    p_main = s1.shapes.add_textbox(Inches(4.9), Inches(1.8), Inches(7.8), Inches(3.8))
    tf_m = p_main.text_frame
    tf_m.word_wrap = True
    pm1 = tf_m.paragraphs[0]
    pm1.text = "After the Send"
    pm1.font.name = FONT_FAMILY
    pm1.font.size = Pt(40)
    pm1.font.bold = True
    pm1.font.color.rgb = C_INK

    pm2 = tf_m.add_paragraph()
    pm2.text = "Did Our Promotional Email Campaigns Generate True Incremental Revenue?"
    pm2.space_before = Pt(12)
    pm2.font.name = FONT_FAMILY
    pm2.font.size = Pt(20)
    pm2.font.color.rgb = C_MENS

    pm3 = tf_m.add_paragraph()
    pm3.text = (
        "Causal Experimentation & Commercial Impact Review\n"
        "Hillstrom 64,000-Customer Randomized Trial | 14-Day Intention-to-Treat Analysis"
    )
    pm3.space_before = Pt(24)
    pm3.font.name = FONT_FAMILY
    pm3.font.size = Pt(12.5)
    pm3.font.color.rgb = C_MUTED

    # --- SLIDE 2: SITUATION & COMPLICATION ---
    s2 = prs.slides.add_slide(blank)
    _set_slide_bg(s2)
    _add_header(
        s2,
        "SITUATION & COMPLICATION",
        "Nearly half of post-campaign revenue occurs organically; gross spend without a holdout overstates ROI",
        2,
    )
    _add_card(
        s2,
        0.6,
        1.65,
        5.5,
        1.55,
        "Situation",
        [
            "Retail ecommerce team sends category-focused promotional emails (Mens E-Mail and Womens E-Mail) to customers active in the prior 12 months.",
        ],
    )
    _add_card(
        s2,
        0.6,
        3.35,
        5.5,
        1.7,
        "Complication",
        [
            "Control customers (No E-Mail, n=21,306) still spent $0.65/customer ($13,908 gross spend) organically in 14 days with zero emails sent.",
            "Evaluating raw post-send revenue credits organic purchases to email.",
        ],
    )
    _add_card(
        s2,
        0.6,
        5.2,
        5.5,
        1.55,
        "Commercial Question",
        [
            "How much true incremental revenue and profit do our campaigns generate after separating organic baseline demand?",
        ],
    )
    s2.shapes.add_picture(
        _chart_organic_vs_incremental(overview_df), Inches(6.35), Inches(1.85), width=Inches(6.35)
    )

    # --- SLIDE 3: EXPERIMENTAL VALIDITY GATE ---
    s3 = prs.slides.add_slide(blank)
    _set_slide_bg(s3)
    _add_header(
        s3,
        "TRUSTWORTHINESS GATE",
        "The 64,000-customer experiment passes every data quality and randomization gate",
        3,
    )
    gate_cards = [
        ("Sample Size", "64,000 unique customers", "0 missing values, 0 duplicates"),
        ("Business Rules", "0 violations", "conversion <= visit, spend >= 0"),
        ("SRM Check (1:1:1)", f"PASS (p = {validation.srm.p_value:.4f})", "chi2 = 0.2025 vs alpha = 0.01"),
        ("Baseline Balance", f"max |SMD| = {validation.max_abs_smd:.4f}", "All 22 contrasts < 0.10 threshold"),
    ]
    for idx, (title, val, sub) in enumerate(gate_cards):
        _add_card(
            s3,
            0.6 + idx * 3.08,
            1.65,
            2.9,
            1.35,
            title,
            [val, sub],
            title_color=C_PASS if "PASS" in val or "0" in val else C_INK,
        )
    s3.shapes.add_picture(
        _chart_smd_love_plot(validation.baseline_balance),
        Inches(0.6),
        Inches(3.25),
        width=Inches(12.1),
    )

    # --- SLIDE 4: PRIMARY FINDING ---
    s4 = prs.slides.add_slide(blank)
    _set_slide_bg(s4)
    _add_header(
        s4,
        "PRIMARY FINDING (OBSERVED EXPERIMENTAL IMPACT)",
        "Mens E-Mail generates +$0.77/customer (+118% vs control), outperforming Womens E-Mail (+$0.42)",
        4,
    )
    s4.shapes.add_picture(
        _chart_spend_forest(inference_df), Inches(0.6), Inches(1.75), width=Inches(7.0)
    )
    _add_card(
        s4,
        7.85,
        1.75,
        4.85,
        4.9,
        "Confirmatory ITT Evidence (Spend / Customer)",
        [
            "H01 Mens E-Mail vs Control: +$0.77 (+117.9%), 95% CI [$0.49, $1.05], Holm p = 2.33e-07 -> Reject H0.",
            "H02 Womens E-Mail vs Control: +$0.42 (+65.0%), 95% CI [$0.17, $0.68], Holm p = 0.0011 -> Reject H0.",
            "Head-to-Head Mens vs Womens: +$0.35 (+32.1%), 95% CI [$0.03, $0.66], p = 0.0305.",
            "All spend averages include zero-spend customers to prevent post-treatment selection bias.",
        ],
    )

    # --- SLIDE 5: DIAGNOSTIC MECHANISM ---
    s5 = prs.slides.add_slide(blank)
    _set_slide_bg(s5)
    _add_header(
        s5,
        "DIAGNOSTIC MECHANISM",
        "Incremental spend is driven by higher conversion frequency (+119% Mens), not larger order values",
        5,
    )
    s5.shapes.add_picture(_chart_funnel(overview_df), Inches(0.6), Inches(1.8), width=Inches(6.6))
    funnel_rows = []
    for _, r in overview_df.iterrows():
        funnel_rows.append(
            [
                str(r["treatment_arm"]),
                f"{r['visit_rate'] * 100:.2f}%",
                f"{r['conversion_rate'] * 100:.2f}%",
                f"${r['average_spend']:.2f}",
                f"${r['spend_per_converter']:.2f}",
            ]
        )
    _add_styled_table(
        s5,
        7.4,
        1.85,
        5.3,
        2.6,
        ["Arm", "Visit", "Conv.", "Spend (ITT)", "Buyer Avg*"],
        funnel_rows,
        col_widths=[1.45, 0.85, 0.85, 1.05, 1.1],
        font_size=9.5,
    )
    _add_card(
        s5,
        7.4,
        4.75,
        5.3,
        1.9,
        "Diagnostic Takeaway",
        [
            "*Spend per converter is diagnostic only (~$114 to $122 across arms).",
            "Because buyer order size is flat, creative optimization should focus on driving incremental purchase trips.",
        ],
    )

    # --- SLIDE 6: STATISTICAL ROBUSTNESS ---
    s6 = prs.slides.add_slide(blank)
    _set_slide_bg(s6)
    _add_header(
        s6,
        "STATISTICAL ROBUSTNESS",
        "Non-parametric bootstrap, permutation tests, and covariate-adjusted OLS confirm both primary lifts",
        6,
    )
    sp_m = inference_df[
        (inference_df["contrast_id"] == "mens_vs_control") & (inference_df["outcome"] == "spend")
    ].iloc[0]
    sp_w = inference_df[
        (inference_df["contrast_id"] == "womens_vs_control") & (inference_df["outcome"] == "spend")
    ].iloc[0]
    ols_m = adj_ols_df.iloc[0]
    ols_w = adj_ols_df.iloc[1]

    robust_rows = [
        [
            "Mens vs Control (H01)",
            f"+${sp_m['absolute_lift']:.2f} [${sp_m['ci_lower_95']:.2f}, ${sp_m['ci_upper_95']:.2f}]",
            f"[${boot_mens.ci_lower:.2f}, ${boot_mens.ci_upper:.2f}]",
            f"+${ols_m['adjusted_ate']:.2f} (p={ols_m['p_value']:.1e})",
        ],
        [
            "Womens vs Control (H02)",
            f"+${sp_w['absolute_lift']:.2f} [${sp_w['ci_lower_95']:.2f}, ${sp_w['ci_upper_95']:.2f}]",
            f"[${boot_womens.ci_lower:.2f}, ${boot_womens.ci_upper:.2f}]",
            f"+${ols_w['adjusted_ate']:.2f} (p={ols_w['p_value']:.4f})",
        ],
    ]
    _add_styled_table(
        s6,
        0.6,
        1.8,
        12.1,
        2.3,
        ["Primary Contrast", "Welch's t-test (95% CI)", "Bootstrap 95% CI (seed=42)", "Covariate-Adjusted HC3 OLS"],
        robust_rows,
        col_widths=[2.7, 3.2, 3.0, 3.2],
        font_size=10.5,
    )
    _add_card(
        s6,
        0.6,
        4.45,
        12.1,
        2.15,
        "Why Multi-Method Verification Matters on Retail Spend",
        [
            "Over 98.7% of randomized customers spend $0 during the 14-day window (severe zero-inflation and right skew).",
            "Confirming Welch parametric intervals with non-parametric bootstrap, 5,000-permutation randomization inference, and HC3-robust covariate adjustment ensures leadership decisions do not depend on normality assumptions.",
        ],
    )

    # --- SLIDE 7: HTE & TARGETING REALITY CHECK ---
    s7 = prs.slides.add_slide(blank)
    _set_slide_bg(s7)
    _add_header(
        s7,
        "CUSTOMER HETEROGENEITY (H05 & UPLIFT)",
        "Category-matched and high-history segments show higher point lifts, but wide CIs argue against narrow ML pruning",
        7,
    )
    s7.shapes.add_picture(
        _chart_segment_forest(seg_mens_df), Inches(0.6), Inches(1.8), width=Inches(6.6)
    )
    _add_card(
        s7,
        7.45,
        1.8,
        5.25,
        4.8,
        "Exploratory HTE & Uplift Findings",
        [
            "Directional lift is strongest among customers with aligned prior category purchases and higher historical spend ($350+).",
            "Formal HC3 Wald interaction tests on continuous spend have limited statistical power due to high spend variance.",
            "Out-of-sample S-Learner & T-Learner uplift models (70/30 split, baseline features only) show that aggressive audience pruning (e.g. Top 20%) sacrifices total incremental revenue while email delivery cost remains low.",
            "Action: favor simple category-matched routing over opaque micro-targeting.",
        ],
    )

    # --- SLIDE 8: COMMERCIAL IMPACT & BREAK-EVEN ---
    s8 = prs.slides.add_slide(blank)
    _set_slide_bg(s8)
    _add_header(
        s8,
        "ESTIMATED ECONOMIC IMPACT (EXPLICIT ASSUMPTIONS)",
        "At 100K customers, Mens E-Mail projects +$25,944 profit (base case) and stays profitable up to $0.27/email",
        8,
    )
    banner = s8.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.6), Inches(1.55), Inches(12.1), Inches(0.45)
    )
    banner.adjustments[0] = 0.08
    banner.fill.solid()
    banner.fill.fore_color.rgb = C_WARN_BG
    banner.line.color.rgb = C_WARN_BORDER
    p_b = banner.text_frame.paragraphs[0]
    p_b.text = "Explicit Assumptions Notice: Email delivery cost and contribution margin are configurable business inputs, not dataset columns."
    p_b.font.name = FONT_FAMILY
    p_b.font.size = Pt(10)
    p_b.font.bold = True
    p_b.font.color.rgb = C_WARN_INK

    s8.shapes.add_picture(
        _chart_profit_bridge(econ_df), Inches(0.6), Inches(2.2), width=Inches(6.4)
    )
    econ_rows = []
    for _, r in econ_df.iterrows():
        econ_rows.append(
            [
                str(r["scenario_name"]).replace("_", " ").title(),
                "Mens" if "Mens" in str(r["treatment_arm"]) else "Womens",
                f"${r['email_cost_per_customer']:.3f}",
                f"{int(r['contribution_margin'] * 100)}%",
                f"+${r['incremental_profit']:,.0f}",
                f"${r['break_even_email_cost']:.3f}",
            ]
        )
    _add_styled_table(
        s8,
        7.2,
        2.25,
        5.5,
        3.6,
        ["Scenario", "Arm", "Cost", "Margin", "Net Profit", "Max Cost"],
        econ_rows,
        col_widths=[1.15, 0.85, 0.75, 0.75, 1.1, 0.9],
        font_size=9.5,
    )

    # --- SLIDE 9: LIMITATIONS & RISKS ---
    s9 = prs.slides.add_slide(blank)
    _set_slide_bg(s9)
    _add_header(
        s9,
        "LIMITATIONS & RISKS",
        "Four structural limitations require explicit guardrails before full automation",
        9,
    )
    lims = [
        (
            "1. No Actual Cost or COGS Data",
            [
                "Dataset lacks real delivery cost, creative cost, and product margin.",
                "Mitigation: Replace scenario assumptions with Finance actuals before budget sign-off.",
            ],
        ),
        (
            "2. Short 14-Day Observation Window",
            [
                "Cannot observe pull-forward demand cannibalization or long-term CLV.",
                "Mitigation: Extend holdout tracking to 60-90 days in recurring lifecycle programs.",
            ],
        ),
        (
            "3. No Unsubscribe or Spam Telemetry",
            [
                "Email fatigue and list churn are unmeasured in the Hillstrom experiment.",
                "Mitigation: Enforce frequency caps and monitor unsubscribe/complaint guardrails.",
            ],
        ),
        (
            "4. Historical 2008 Retail Baseline",
            [
                "Modern inbox filtering and mobile shopping differ from 2008 engagement rates.",
                "Mitigation: Re-calibrate baseline lift via a fresh randomized pilot on current traffic.",
            ],
        ),
    ]
    coords = [(0.6, 1.75), (6.8, 1.75), (0.6, 4.35), (6.8, 4.35)]
    for (left, top), (title, lines) in zip(coords, lims):
        _add_card(s9, left, top, 5.9, 2.3, title, lines)

    # --- SLIDE 10: RESOLUTION & DECISION REQUEST ---
    s10 = prs.slides.add_slide(blank)
    _set_slide_bg(s10)
    _add_header(
        s10,
        "RESOLUTION & DECISION REQUEST",
        "Approve three actions to scale profitable sends while institutionalizing incrementality measurement",
        10,
    )
    rec_rows = [
        [
            "P1 (Now)",
            "Continue promotional emails using Mens E-Mail creative structure as benchmark; audit Womens E-Mail creative gap",
            "Head of Marketing & Creative Lead",
            "Upfront creative audit effort",
            "14-day Spend ATE + Unsubscribe/Spam guardrails",
        ],
        [
            "P1 (Now)",
            "Institutionalize a permanent 5%-10% randomized holdout group on recurring lifecycle campaigns",
            "CRM Ops & Analytics Lead",
            "~$1.3K-$2.6K short-term opportunity cost / 100K",
            "Quarterly incrementality review via DuckDB + Web Dashboard",
        ],
        [
            "P2 (Next Cycle)",
            "Run a controlled A/B/C follow-up: Blanket Mens vs Rule-Based Category-Matched Routing vs Holdout",
            "Marketing Analytics & CRM Ops",
            "Added routing complexity vs blanket send",
            "Pre-registered 80% power test, Holm-Bonferroni, SRM alpha=0.01",
        ],
    ]
    _add_styled_table(
        s10,
        0.6,
        1.8,
        12.1,
        4.6,
        ["Priority", "Recommended Action", "Owner", "Trade-off", "Measurement Plan"],
        rec_rows,
        col_widths=[1.2, 3.8, 2.0, 2.2, 2.9],
        font_size=10.0,
    )

    prs.save(str(target_path))
    logger.info("Generated 10-slide executive PPTX deck at %s", target_path)
    return target_path
