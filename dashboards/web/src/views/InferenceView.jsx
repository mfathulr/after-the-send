import { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { buildForestPlotOption, fmtP, fmtPct, fmtPp, fmtUsd, getChartTheme } from "../theme.js";

export default function InferenceView({ data, isDark, isCompact }) {
  const [perfMetric, setPerfMetric] = useState("spend");
  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const perfForestOption = useMemo(() => {
    const rows = data.inference
      .filter((r) => r.outcome === perfMetric)
      .map((r) => ({
        label: `${r.treatment_arm} vs ${r.control_arm}`,
        low: r.ci_lower_95,
        est: r.absolute_lift,
        high: r.ci_upper_95,
      }));
    const unit = perfMetric === "spend" ? "usd" : "pp";
    const xLabel =
      perfMetric === "spend"
        ? "Incremental Spend per Customer (USD, 95% CI)"
        : perfMetric === "conversion"
          ? "Conversion Rate Lift (percentage points, 95% CI)"
          : "Visit Rate Lift (percentage points, 95% CI)";
    const color = perfMetric === "spend" ? chartColors.mens : chartColors.womens;
    return buildForestPlotOption(rows, xLabel, color, unit, isCompact, isDark);
  }, [data, perfMetric, isCompact, isDark, chartColors]);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Confirmatory Statistical Summary"
        subtitle="Intention-to-Treat estimates with Holm-Bonferroni multiplicity control and bootstrap verification"
        rightControl={
          <div className="flex gap-1" role="group" aria-label="Outcome metric selector">
            {[
              { id: "spend", label: "Spend ($)" },
              { id: "conversion", label: "Conversion (pp)" },
              { id: "visit", label: "Visit (pp)" },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPerfMetric(m.id)}
                className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                  perfMetric === m.id
                    ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                    : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
      />

      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
          Treatment Effect Confidence Intervals (95% CI)
        </h3>
        <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
          Compare incremental lift across engagement, conversion, and revenue
        </p>
        <EChart option={perfForestOption} height={280} />
      </div>

      {data.robustness && data.robustness.length > 0 && (
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Methodological Robustness: Parametric vs Non-Parametric 95% CIs (Spend)
          </h3>
          <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
            Consistent confidence bounds across Welch's t-test and 2,000-iteration percentile
            bootstrap
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {data.robustness.map((b) => {
              const w = data.inference.find(
                (r) => r.contrast_id === b.contrast_id && r.outcome === "spend"
              );
              return (
                <div
                  key={b.contrast_id}
                  className="rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] p-3.5 text-xs tabular-nums"
                >
                  <p className="font-semibold text-[var(--app-ink-primary)]">
                    {b.treatment_arm} vs {b.control_arm}
                  </p>
                  <p className="mt-1.5 text-[var(--app-ink-secondary)]">
                    Parametric 95% CI: [{fmtUsd(w.ci_lower_95, 2)}, {fmtUsd(w.ci_upper_95, 2)}]
                  </p>
                  <p className="mt-0.5 font-medium text-[var(--app-accent)]">
                    Bootstrap 95% CI: [{fmtUsd(b.bootstrap_ci_lower_95, 2)},{" "}
                    {fmtUsd(b.bootstrap_ci_upper_95, 2)}]
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[var(--app-ink-primary)]">
          Complete Hypothesis Test Ledger
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] bg-[var(--app-bg)] text-xs font-medium text-[var(--app-ink-secondary)]">
                <th className="px-3 py-2.5">Comparison</th>
                <th className="px-3 py-2.5">Outcome</th>
                <th className="px-3 py-2.5 text-right">Treatment</th>
                <th className="px-3 py-2.5 text-right">Control</th>
                <th className="px-3 py-2.5 text-right">Absolute Lift</th>
                <th className="px-3 py-2.5 text-right">Relative Lift</th>
                <th className="px-3 py-2.5 text-right">95% CI</th>
                <th className="px-3 py-2.5 text-right">Raw p</th>
                <th className="px-3 py-2.5 text-right">Holm p</th>
                <th className="px-3 py-2.5">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)] text-xs tabular-nums">
              {data.inference.map((r) => {
                const isSpend = r.outcome === "spend";
                const fmtVal = (v) => (isSpend ? fmtUsd(v, 2) : fmtPct(v, 2));
                const fmtLift = (v) =>
                  isSpend ? `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}` : fmtPp(v, 2);
                return (
                  <tr key={`${r.contrast_id}-${r.outcome}`} className="hover:bg-[var(--app-bg)]">
                    <td className="px-3 py-2.5 font-medium text-[var(--app-ink-primary)]">
                      {r.treatment_arm} vs {r.control_arm}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-[var(--app-ink-secondary)]">
                      {r.outcome}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                      {fmtVal(r.treatment_metric)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                      {fmtVal(r.control_metric)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-[var(--app-ink-primary)]">
                      {fmtLift(r.absolute_lift)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                      {r.relative_lift >= 0 ? "+" : ""}
                      {(r.relative_lift * 100).toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-muted)]">
                      [{fmtVal(r.ci_lower_95)}, {fmtVal(r.ci_upper_95)}]
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                      {fmtP(r.p_value)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                      {r.contrast_tier === "primary"
                        ? fmtP(r.p_value_holm_primary)
                        : "Secondary"}
                    </td>
                    <td className="px-3 py-2.5">
                      {r.statistically_significant_05 ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--app-border)] bg-[var(--app-bg)] px-2 py-0.5 text-xs font-medium"
                          style={{ color: "var(--app-good)" }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Significant
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--app-border)] bg-[var(--app-bg)] px-2 py-0.5 text-xs font-medium text-[var(--app-ink-muted)]">
                          Inconclusive
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
