"""Consistent Matplotlib styling and color palette for After the Send."""

from __future__ import annotations

import matplotlib.pyplot as plt

ARM_COLORS: dict[str, str] = {
    "Mens E-Mail": "#2b6cb0",
    "Womens E-Mail": "#319795",
    "No E-Mail": "#718096",
}


def apply_plot_style() -> None:
    """Apply clean, publication-ready Matplotlib defaults."""
    plt.rcParams.update(
        {
            "figure.facecolor": "white",
            "axes.facecolor": "white",
            "axes.edgecolor": "#cbd5e0",
            "axes.grid": True,
            "grid.color": "#e2e8f0",
            "grid.linestyle": ":",
            "grid.alpha": 0.8,
            "axes.spines.top": False,
            "axes.spines.right": False,
            "font.size": 10,
            "axes.titlesize": 12,
            "axes.titleweight": "bold",
        }
    )
