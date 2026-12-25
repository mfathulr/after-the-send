"""Bootstrap confidence interval utilities for skewed experiment outcomes."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class BootstrapResult:
    """Result of a two-sample non-parametric bootstrap for difference in means."""

    observed_diff: float
    bootstrap_mean: float
    bootstrap_se: float
    ci_lower: float
    ci_upper: float
    confidence_level: float
    n_iterations: int
    seed: int


def bootstrap_mean_difference(
    treatment: np.ndarray,
    control: np.ndarray,
    n_iterations: int = 5000,
    confidence_level: float = 0.95,
    seed: int = 42,
    return_distribution: bool = False,
) -> BootstrapResult | tuple[BootstrapResult, np.ndarray]:
    """Compute a reproducible percentile bootstrap CI for E[T] - E[C]."""
    t_arr = np.asarray(treatment, dtype=float)
    c_arr = np.asarray(control, dtype=float)
    n_t = len(t_arr)
    n_c = len(c_arr)
    if n_t == 0 or n_c == 0:
        raise ValueError("Treatment and control arrays must be non-empty.")

    rng = np.random.default_rng(seed)
    diffs = np.empty(n_iterations, dtype=float)
    batch_size = 250
    for start in range(0, n_iterations, batch_size):
        end = min(start + batch_size, n_iterations)
        k = end - start
        t_idx = rng.integers(0, n_t, size=(k, n_t))
        c_idx = rng.integers(0, n_c, size=(k, n_c))
        diffs[start:end] = t_arr[t_idx].mean(axis=1) - c_arr[c_idx].mean(axis=1)

    alpha = 1.0 - confidence_level
    ci_lower = float(np.quantile(diffs, alpha / 2.0))
    ci_upper = float(np.quantile(diffs, 1.0 - alpha / 2.0))

    result = BootstrapResult(
        observed_diff=float(t_arr.mean() - c_arr.mean()),
        bootstrap_mean=float(diffs.mean()),
        bootstrap_se=float(diffs.std(ddof=1)),
        ci_lower=ci_lower,
        ci_upper=ci_upper,
        confidence_level=float(confidence_level),
        n_iterations=int(n_iterations),
        seed=int(seed),
    )
    if return_distribution:
        return result, diffs
    return result
