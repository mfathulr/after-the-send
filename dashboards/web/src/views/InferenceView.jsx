import { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SortableTh from "../components/SortableTh.jsx";
import { buildForestPlotOption, fmtP, fmtPct, fmtPp, fmtUsd, getChartTheme } from "../theme.js";

export default function InferenceView({
  data,
  controlArm,
  isDark,
  isCompact,
  onDrillToSegments,
}) {
  const [perfMetric, setPerfMetric] = useState("spend");
  const [tableFilter, setTableFilter] = useState("all");
  const [sort, setSort] = useState({ key: "p_value", dir: "asc" });
  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const metricRows = useMemo(
    () => data.inference.filter((r) => r.outcome === perfMetric),
    [data, perfMetric]
  );

  const mensRow = metricRows.find((r) => r.contrast_id === "mens_vs_control");
  const womensRow = metricRows.find((r) => r.contrast_id === "womens_vs_control");
  const h2hRow = metricRows.find((r) => r.contrast_id === "mens_vs_womens");

  const perfForestOption = useMemo(() => {
    const rows = metricRows.map((r) => ({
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
  }, [metricRows, perfMetric, isCompact, isDark, chartColors]);

  const sortedLedger = useMemo(() => {
    const base =
      tableFilter === "all"
        ? data.inference
        : data.inference.filter((r) => r.outcome === tableFilter);
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...base].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === "string") return av.localeCompare(bv) * dir;
      return ((av ?? 999) - (bv ?? 999)) * dir;
    });
  }, [data, tableFilter, sort]);

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" }
    );
  };

  const fmtMetricLift = (val) =>
    perfMetric === "spend" ? `${val >= 0 ? "+" : ""}${fmtUsd(val, 2)}` : fmtPp(val, 2);
  const fmtBaseline = () => {
    if (perfMetric === "spend") return fmtUsd(controlArm.average_spend, 2);
    if (perfMetric === "conversion") return fmtPct(controlArm.conversion_rate, 2);
    return fmtPct(controlArm.visit_rate, 1);
  };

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
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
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

      {/* Layer 1: 4 Anchored KPI Cards synced to active metric */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Mens vs Control ({perfMetric})
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtMetricLift(mensRow.absolute_lift)}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: "var(--app-good)" }}>
            +{(mensRow.relative_lift * 100).toFixed(0)}% | Holm p{" "}
            {fmtP(mensRow.p_value_holm_primary)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Womens vs Control ({perfMetric})
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtMetricLift(womensRow.absolute_lift)}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: "var(--app-good)" }}>
            +{(womensRow.relative_lift * 100).toFixed(0)}% | Holm p{" "}
            {fmtP(womensRow.p_value_holm_primary)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Mens vs Womens ({perfMetric})
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtMetricLift(h2hRow.absolute_lift)}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            +{(h2hRow.relative_lift * 100).toFixed(0)}% | Raw p {fmtP(h2hRow.p_value)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Control Baseline ({perfMetric})
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtBaseline()}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            n = {controlArm.assigned_customers.toLocaleString()} holdout customers
          </p>
        </div>
      </div>

      {/* Layer 2: Forest Plot + Parametric vs Bootstrap Check */}
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
          Treatment Effect Confidence Intervals (95% CI)
        </h3>
        <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
          Horizontal bars show 95% confidence bounds relative to zero effect
        </p>
        <EChart option={perfForestOption} height={270} />

        {data.robustness && data.robustness.length > 0 && (
          <div className="mt-4 grid gap-3 border-t border-[var(--app-border)] pt-4 md:grid-cols-3">
            {data.robustness.map((b) => {
              const w = data.inference.find(
                (r) => r.contrast_id === b.contrast_id && r.outcome === "spend"
              );
              return (
                <div
                  key={b.contrast_id}
                  className="rounded-lg border border-[var(--app-border)] bg-[var(--app-bg)] p-3 text-xs tabular-nums"
                >
                  <p className="font-semibold text-[var(--app-ink-primary)]">
                    {b.treatment_arm} vs {b.control_arm} (Spend)
                  </p>
                  <p className="mt-1 text-[var(--app-ink-secondary)]">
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
        )}
      </div>

      {/* Layer 3: Filterable & Sortable Hypothesis Test Ledger with Drill-Through */}
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Complete Hypothesis Test Ledger
          </h3>
          <div className="flex gap-1" role="group" aria-label="Filter table by outcome">
            {["all", "spend", "conversion", "visit"].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setTableFilter(opt)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  tableFilter === opt
                    ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                    : "border-[var(--app-border)] bg-[var(--app-bg)] text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] bg-[var(--app-bg)]">
                <SortableTh label="Comparison" sortKey="treatment_arm" activeSort={sort} onSort={handleSort} />
                <SortableTh label="Outcome" sortKey="outcome" activeSort={sort} onSort={handleSort} />
                <SortableTh label="Treatment" sortKey="treatment_metric" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Control" sortKey="control_metric" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Absolute Lift" sortKey="absolute_lift" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Relative Lift" sortKey="relative_lift" activeSort={sort} onSort={handleSort} align="right" />
                <th className="px-3 py-2.5 text-right text-xs font-medium text-[var(--app-ink-secondary)]">
                  95% CI
                </th>
                <SortableTh label="Raw p" sortKey="p_value" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Holm p" sortKey="p_value_holm_primary" activeSort={sort} onSort={handleSort} align="right" />
                <th className="px-3 py-2.5 text-xs font-medium text-[var(--app-ink-secondary)]">
                  Result
                </th>
                <th className="px-3 py-2.5 text-right text-xs font-medium text-[var(--app-ink-secondary)]">
                  Explore
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)] text-xs tabular-nums">
              {sortedLedger.map((r) => {
                const isSpend = r.outcome === "spend";
                const fmtVal = (v) => (isSpend ? fmtUsd(v, 2) : fmtPct(v, 2));
                const fmtLift = (v) =>
                  isSpend ? `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}` : fmtPp(v, 2);
                const canDrill = r.control_arm === "No E-Mail";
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
                    <td className="px-3 py-2.5 text-right">
                      {canDrill ? (
                        <button
                          type="button"
                          onClick={() => onDrillToSegments(r.treatment_arm)}
                          className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] px-2 py-1 text-xs font-medium text-[var(--app-accent)] hover:bg-[var(--app-bg)]"
                        >
                          Segments
                        </button>
                      ) : (
                        <span className="text-[var(--app-ink-muted)]">n/a</span>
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
