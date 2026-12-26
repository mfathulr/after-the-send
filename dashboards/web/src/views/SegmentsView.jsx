import { useMemo, useState } from "react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { buildForestPlotOption, fmtP, fmtPp, fmtUsd, getChartTheme } from "../theme.js";

const DIMENSIONS = [
  { value: "prior_category_preference", label: "Prior Category Preference" },
  { value: "history_tier", label: "Historical Spend Tier" },
  { value: "recency_bucket", label: "Purchase Recency" },
  { value: "customer_tenure", label: "Customer Tenure" },
  { value: "channel", label: "Acquisition Channel" },
  { value: "zip_code", label: "Geography" },
];

export default function SegmentsView({ data, isDark, isCompact }) {
  const [segArm, setSegArm] = useState("Mens E-Mail");
  const [segDim, setSegDim] = useState("prior_category_preference");

  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const filteredSegments = useMemo(
    () =>
      data.segments
        .filter((r) => r.treatment_arm === segArm && r.segment_dimension === segDim)
        .sort((a, b) => a.spend_ate - b.spend_ate),
    [data, segArm, segDim]
  );

  const currentInteraction = useMemo(
    () =>
      data.interactions.find(
        (r) => r.treatment_arm === segArm && r.segment_dimension === segDim
      ),
    [data, segArm, segDim]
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
        title="Segment Response & Heterogeneity Analysis"
        subtitle="Exploratory subgroup estimates paired with formal treatment-by-segment interaction testing"
        rightControl={
          currentInteraction && (
            <div className="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-1.5 text-xs font-medium text-[var(--app-ink-secondary)] tabular-nums">
              Interaction Test (Spend): p = {fmtP(currentInteraction.p_value)} (FDR-adjusted p ={" "}
              {fmtP(currentInteraction.p_value_bh)})
            </div>
          )
        }
      />

      <div className="flex flex-wrap items-end gap-4">
        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--app-ink-secondary)]">
          Campaign Arm
          <select
            value={segArm}
            onChange={(e) => setSegArm(e.target.value)}
            className="min-h-[40px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-sm font-medium text-[var(--app-ink-primary)]"
          >
            <option value="Mens E-Mail">Mens E-Mail vs Control</option>
            <option value="Womens E-Mail">Womens E-Mail vs Control</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs font-medium text-[var(--app-ink-secondary)]">
          Customer Dimension
          <select
            value={segDim}
            onChange={(e) => setSegDim(e.target.value)}
            className="min-h-[40px] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2 text-sm font-medium text-[var(--app-ink-primary)]"
          >
            {DIMENSIONS.map((d) => (
              <option key={d.value} value={d.value}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
          Incremental Spend by Customer Segment (95% Confidence Intervals)
        </h3>
        <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
          Intervals crossing zero indicate insufficient statistical evidence for that subgroup alone
        </p>
        <EChart option={segmentForestOption} height={310} />
      </div>

      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[var(--app-ink-primary)]">
          Segment Breakdown
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] bg-[var(--app-bg)] text-xs font-medium text-[var(--app-ink-secondary)]">
                <th className="px-3 py-2.5">Segment</th>
                <th className="px-3 py-2.5 text-right">Treatment n</th>
                <th className="px-3 py-2.5 text-right">Control n</th>
                <th className="px-3 py-2.5 text-right">Conversion Lift</th>
                <th className="px-3 py-2.5 text-right">Incremental Spend</th>
                <th className="px-3 py-2.5 text-right">95% CI</th>
                <th className="px-3 py-2.5 text-right">Adjusted p-value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)] text-xs tabular-nums">
              {[...filteredSegments].reverse().map((r) => (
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
                  <td className="px-3 py-2.5 text-right font-medium text-[var(--app-ink-primary)]">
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
