import { useMemo, useState } from "react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SortableTh from "../components/SortableTh.jsx";
import { buildForestPlotOption, fmtP, fmtPp, fmtUsd, getChartTheme } from "../theme.js";

const DIMENSIONS = [
  { value: "prior_category_preference", label: "Prior Category Preference" },
  { value: "history_tier", label: "Historical Spend Tier" },
  { value: "recency_bucket", label: "Purchase Recency" },
  { value: "customer_tenure", label: "Customer Tenure" },
  { value: "channel", label: "Acquisition Channel" },
  { value: "zip_code", label: "Geography" },
];

export default function SegmentsView({
  data,
  segArm,
  setSegArm,
  segDim,
  setSegDim,
  isDark,
  isCompact,
}) {
  const [sort, setSort] = useState({ key: "spend_ate", dir: "desc" });
  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const filteredSegments = useMemo(
    () =>
      data.segments
        .filter((r) => r.treatment_arm === segArm && r.segment_dimension === segDim)
        .sort((a, b) => a.spend_ate - b.spend_ate),
    [data, segArm, segDim]
  );

  const sortedTableRows = useMemo(() => {
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filteredSegments].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === "string") return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
  }, [filteredSegments, sort]);

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "desc" }
    );
  };

  const overallContrast = useMemo(
    () =>
      data.inference.find(
        (r) => r.treatment_arm === segArm && r.control_arm === "No E-Mail" && r.outcome === "spend"
      ),
    [data, segArm]
  );

  const currentInteraction = useMemo(
    () =>
      data.interactions.find(
        (r) => r.treatment_arm === segArm && r.segment_dimension === segDim
      ),
    [data, segArm, segDim]
  );

  const topSegment = useMemo(() => {
    if (!filteredSegments.length) return null;
    return filteredSegments[filteredSegments.length - 1];
  }, [filteredSegments]);

  const positiveCiCount = useMemo(
    () => filteredSegments.filter((r) => r.spend_ci_lower_95 > 0).length,
    [filteredSegments]
  );

  const segmentForestOption = useMemo(() => {
    if (!filteredSegments.length) return null;
    const rows = filteredSegments.map((r) => ({
      label: r.segment_value,
      low: r.spend_ci_lower_95,
      est: r.spend_ate,
      high: r.spend_ci_upper_95,
    }));
    const armColor = segArm === "Mens E-Mail" ? chartColors.mens : chartColors.womens;
    return buildForestPlotOption(
      rows,
      "Incremental Spend per Customer (USD, 95% CI)",
      armColor,
      "usd",
      isCompact,
      isDark
    );
  }, [filteredSegments, segArm, isCompact, isDark, chartColors]);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Segment Response & Heterogeneity"
        subtitle="Exploratory subgroup lift paired with formal treatment-by-segment interaction tests"
        rightControl={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Campaign arm"
              value={segArm}
              onChange={(e) => setSegArm(e.target.value)}
              className="min-h-[36px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-xs font-medium text-[var(--app-ink-primary)]"
            >
              <option value="Mens E-Mail">Mens E-Mail vs Control</option>
              <option value="Womens E-Mail">Womens E-Mail vs Control</option>
            </select>
            <select
              aria-label="Customer dimension"
              value={segDim}
              onChange={(e) => setSegDim(e.target.value)}
              className="min-h-[36px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-2.5 py-1 text-xs font-medium text-[var(--app-ink-primary)]"
            >
              {DIMENSIONS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {/* Layer 1: 4 Anchored KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Overall {segArm} Lift
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            +{fmtUsd(overallContrast.absolute_lift, 2)}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            Benchmark across all segments (n = {overallContrast.n_treatment.toLocaleString()})
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Highest Point-Lift Segment
          </p>
          <p className="mt-1.5 text-xl font-semibold tracking-tight text-[var(--app-ink-primary)] truncate">
            {topSegment ? topSegment.segment_value : "n/a"}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: "var(--app-good)" }}>
            {topSegment
              ? `+${fmtUsd(topSegment.spend_ate, 2)} (vs +${fmtUsd(overallContrast.absolute_lift, 2)} avg)`
              : ""}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Subgroups with 95% CI &gt; $0
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {positiveCiCount} / {filteredSegments.length}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            {filteredSegments.length - positiveCiCount} subgroup(s) cross zero
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Interaction Test (Spend)
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            p = {currentInteraction ? fmtP(currentInteraction.p_value) : "n/a"}
          </p>
          <p className="mt-1 text-xs text-[var(--app-ink-muted)] tabular-nums">
            FDR-adjusted p = {currentInteraction ? fmtP(currentInteraction.p_value_bh) : "n/a"}
          </p>
        </div>
      </div>

      {/* Layer 2: Diagnostic Forest Plot */}
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
          Incremental Spend by Segment (95% Confidence Intervals)
        </h3>
        <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
          Intervals crossing zero indicate insufficient statistical evidence for that subgroup alone
        </p>
        <EChart option={segmentForestOption} height={310} />
      </div>

      {/* Layer 3: Sortable Segment Detail Table */}
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[var(--app-ink-primary)]">
          Segment Breakdown
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] bg-[var(--app-bg)]">
                <SortableTh label="Segment" sortKey="segment_value" activeSort={sort} onSort={handleSort} />
                <SortableTh label="Treatment n" sortKey="n_treatment" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Control n" sortKey="n_control" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Conversion Lift" sortKey="conversion_lift" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Incremental Spend" sortKey="spend_ate" activeSort={sort} onSort={handleSort} align="right" />
                <th className="px-3 py-2.5 text-right text-xs font-medium text-[var(--app-ink-secondary)]">
                  95% CI
                </th>
                <SortableTh label="Adjusted p-value" sortKey="spend_p_value_bh" activeSort={sort} onSort={handleSort} align="right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)] text-xs tabular-nums">
              {sortedTableRows.map((r) => (
                <tr key={r.segment_value} className="hover:bg-[var(--app-bg)]">
                  <td className="px-3 py-2.5 font-medium text-[var(--app-ink-primary)]">
                    {r.segment_value}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {r.n_treatment.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {r.n_control.toLocaleString()}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {fmtPp(r.conversion_lift, 2)}
                  </td>
                  <td
                    className="px-3 py-2.5 text-right font-medium"
                    style={{
                      color:
                        r.spend_ci_lower_95 > 0
                          ? "var(--app-good)"
                          : r.spend_ate < 0
                            ? "var(--app-alert)"
                            : "var(--app-ink-primary)",
                    }}
                  >
                    {r.spend_ate >= 0 ? "+" : ""}
                    {fmtUsd(r.spend_ate, 2)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-muted)]">
                    [{fmtUsd(r.spend_ci_lower_95, 2)}, {fmtUsd(r.spend_ci_upper_95, 2)}]
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {fmtP(r.spend_p_value_bh)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
