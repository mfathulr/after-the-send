import { useMemo, useState } from "react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import SortableTh from "../components/SortableTh.jsx";
import { fmtP, fmtUsd, getChartTheme } from "../theme.js";

function computeScenario(ate, audience, emailCost, margin) {
  const campaignCost = audience * emailCost;
  const incRev = audience * ate;
  const incContrib = incRev * margin;
  const cogsDeduction = incRev - incContrib;
  const incProfit = incContrib - campaignCost;
  const roi = campaignCost > 0 ? incProfit / campaignCost : 0;
  const breakEvenCost = ate * margin;
  return { campaignCost, incRev, cogsDeduction, incContrib, incProfit, roi, breakEvenCost };
}

export default function SimulatorView({
  data,
  mensSpend,
  womensSpend,
  controlArm,
  isDark,
  isCompact,
  onDrillToSegments,
}) {
  const [activePreset, setActivePreset] = useState("base_case");
  const [audience, setAudience] = useState(100000);
  const [emailCost, setEmailCost] = useState(0.01);
  const [marginPct, setMarginPct] = useState(35);
  const [sort, setSort] = useState({ key: "incProfit", dir: "desc" });

  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const econMetrics = useMemo(() => {
    const margin = marginPct / 100;
    return {
      mens: computeScenario(mensSpend.absolute_lift, audience, emailCost, margin),
      womens: computeScenario(womensSpend.absolute_lift, audience, emailCost, margin),
    };
  }, [mensSpend, womensSpend, audience, emailCost, marginPct]);

  const scenarioRows = useMemo(() => {
    const rows = [];
    const arms = [
      { arm: "Mens E-Mail", ate: mensSpend.absolute_lift },
      { arm: "Womens E-Mail", ate: womensSpend.absolute_lift },
    ];
    data.economic_assumptions.scenarios.forEach((sc) => {
      arms.forEach(({ arm, ate }) => {
        const res = computeScenario(
          ate,
          sc.target_audience,
          sc.email_cost_per_customer,
          sc.contribution_margin
        );
        rows.push({
          id: `${sc.name}-${arm}`,
          scenario: sc.name.replace("_", " "),
          arm,
          audience: sc.target_audience,
          emailCost: sc.email_cost_per_customer,
          margin: sc.contribution_margin,
          ...res,
        });
      });
    });

    if (!activePreset) {
      arms.forEach(({ arm, ate }) => {
        const res = computeScenario(ate, audience, emailCost, marginPct / 100);
        rows.push({
          id: `custom-${arm}`,
          scenario: "custom",
          arm,
          audience,
          emailCost,
          margin: marginPct / 100,
          ...res,
        });
      });
    }

    const dir = sort.dir === "asc" ? 1 : -1;
    return rows.sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (typeof av === "string") return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
  }, [data, mensSpend, womensSpend, activePreset, audience, emailCost, marginPct, sort]);

  const handleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "desc" }
    );
  };

  const econBridgeOption = useMemo(() => {
    const t = chartColors;
    const m = econMetrics.mens;
    const rev = Math.round(m.incRev);
    const cogs = Math.round(m.cogsDeduction);
    const contrib = Math.round(m.incContrib);
    const cost = Math.round(m.campaignCost);
    const profit = Math.round(m.incProfit);

    return {
      backgroundColor: "transparent",
      textStyle: { fontFamily: '"IBM Plex Sans", system-ui, sans-serif' },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        backgroundColor: t.tooltipBg,
        borderColor: t.tooltipBorder,
        textStyle: { color: t.ink, fontSize: 12 },
        formatter: (params) => {
          const item = params.find((p) => p.seriesName !== "Base" && p.value !== "-");
          if (!item) return "";
          return `<strong>${item.name}</strong><br/>${fmtUsd(Number(item.value), 0)}`;
        },
      },
      grid: { left: 68, right: 20, top: 26, bottom: 44 },
      xAxis: {
        type: "category",
        data: [
          "Incremental Revenue",
          "Product Cost",
          "Contribution",
          "Campaign Cost",
          "Net Profit",
        ],
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
        axisLabel: { color: t.ink, interval: 0, fontSize: isCompact ? 10 : 11 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: t.grid, type: "dashed" } },
        axisLabel: { color: t.muted, formatter: (v) => `$${(v / 1000).toFixed(0)}k` },
      },
      series: [
        {
          name: "Base",
          type: "bar",
          stack: "bridge",
          silent: true,
          itemStyle: { color: "transparent" },
          data: [0, contrib, 0, Math.max(0, profit), 0],
        },
        {
          name: "Value",
          type: "bar",
          stack: "bridge",
          barWidth: "48%",
          itemStyle: { color: t.mens, borderRadius: [4, 4, 0, 0] },
          label: {
            show: true,
            position: "top",
            fontSize: 11,
            color: t.ink,
            formatter: (p) => fmtUsd(p.value, 0),
          },
          data: [rev, "-", contrib, "-", profit],
        },
        {
          name: "Deduction",
          type: "bar",
          stack: "bridge",
          barWidth: "48%",
          itemStyle: { color: t.deduction, borderRadius: [4, 4, 0, 0] },
          label: {
            show: true,
            position: "top",
            fontSize: 11,
            color: t.muted,
            formatter: (p) => `-${fmtUsd(p.value, 0)}`,
          },
          data: ["-", cogs, "-", cost, "-"],
        },
      ],
    };
  }, [econMetrics, isCompact, chartColors]);

  const applyPreset = (name) => {
    const sc = data.economic_assumptions.scenarios.find((s) => s.name === name);
    if (!sc) return;
    setActivePreset(name);
    setAudience(sc.target_audience);
    setEmailCost(sc.email_cost_per_customer);
    setMarginPct(Math.round(sc.contribution_margin * 100));
  };

  const maxBreakEvenBar = Math.max(econMetrics.mens.breakEvenCost, emailCost, 0.3);

  return (
    <section className="space-y-5">
      <PageHeader
        title="Commercial Impact & Break-Even Simulator"
        subtitle="Configurable cost and margin assumptions paired with observed 14-day incremental spend"
        rightControl={
          <div className="flex gap-1.5" role="group" aria-label="Scenario presets">
            {[
              { id: "conservative", label: "Conservative" },
              { id: "base_case", label: "Base Case" },
              { id: "optimistic", label: "Optimistic" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  activePreset === p.id
                    ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                    : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        }
      />

      {/* Layer 1: 4 Anchored KPI Cards (Above the fold) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Mens Projected Net Profit
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtUsd(econMetrics.mens.incProfit, 0)}
          </p>
          <p
            className="mt-1 text-xs font-medium tabular-nums"
            style={{
              color: econMetrics.mens.incProfit > 0 ? "var(--app-good)" : "var(--app-alert)",
            }}
          >
            ROI {(econMetrics.mens.roi * 100).toFixed(0)}% | Max cost $
            {econMetrics.mens.breakEvenCost.toFixed(3)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Womens Projected Net Profit
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            {fmtUsd(econMetrics.womens.incProfit, 0)}
          </p>
          <p
            className="mt-1 text-xs font-medium tabular-nums"
            style={{
              color: econMetrics.womens.incProfit > 0 ? "var(--app-good)" : "var(--app-alert)",
            }}
          >
            ROI {(econMetrics.womens.roi * 100).toFixed(0)}% | Max cost $
            {econMetrics.womens.breakEvenCost.toFixed(3)}
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Mens Incremental Spend
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            +{fmtUsd(mensSpend.absolute_lift, 2)}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: "var(--app-good)" }}>
            +{(mensSpend.relative_lift * 100).toFixed(0)}% vs {fmtUsd(controlArm.average_spend, 2)}{" "}
            control (Holm p {fmtP(mensSpend.p_value_holm_primary)})
          </p>
        </div>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
          <p className="text-xs font-medium text-[var(--app-ink-muted)]">
            Womens Incremental Spend
          </p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
            +{fmtUsd(womensSpend.absolute_lift, 2)}
          </p>
          <p className="mt-1 text-xs font-medium tabular-nums" style={{ color: "var(--app-good)" }}>
            +{(womensSpend.relative_lift * 100).toFixed(0)}% vs{" "}
            {fmtUsd(controlArm.average_spend, 2)} control (Holm p{" "}
            {fmtP(womensSpend.p_value_holm_primary)})
          </p>
        </div>
      </div>

      {/* Layer 2: Interactive Controls + Diagnostic Waterfall Bridge */}
      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <aside className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Assumption Controls
          </h3>
          <p className="mt-0.5 text-xs" style={{ color: "var(--app-warn)" }}>
            Cost and margin are scenario inputs, not observed dataset fields
          </p>

          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label htmlFor="aud-slider" className="font-medium text-[var(--app-ink-secondary)]">
                  Target Audience
                </label>
                <strong className="font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  {audience.toLocaleString("en-US")}
                </strong>
              </div>
              <input
                id="aud-slider"
                type="range"
                min="10000"
                max="500000"
                step="10000"
                value={audience}
                onChange={(e) => {
                  setActivePreset("");
                  setAudience(Number(e.target.value));
                }}
                className="w-full accent-[var(--app-accent)]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label htmlFor="cost-slider" className="font-medium text-[var(--app-ink-secondary)]">
                  Delivery Cost / Customer ($)
                </label>
                <strong className="font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  ${emailCost.toFixed(3)}
                </strong>
              </div>
              <input
                id="cost-slider"
                type="range"
                min="0.002"
                max="0.15"
                step="0.002"
                value={emailCost}
                onChange={(e) => {
                  setActivePreset("");
                  setEmailCost(Number(e.target.value));
                }}
                className="w-full accent-[var(--app-accent)]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex justify-between text-xs">
                <label
                  htmlFor="margin-slider"
                  className="font-medium text-[var(--app-ink-secondary)]"
                >
                  Contribution Margin (%)
                </label>
                <strong className="font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  {marginPct}%
                </strong>
              </div>
              <input
                id="margin-slider"
                type="range"
                min="10"
                max="70"
                step="1"
                value={marginPct}
                onChange={(e) => {
                  setActivePreset("");
                  setMarginPct(Number(e.target.value));
                }}
                className="w-full accent-[var(--app-accent)]"
              />
            </div>
          </div>

          <div className="mt-5 space-y-3 border-t border-[var(--app-border)] pt-4">
            <p className="text-xs font-semibold text-[var(--app-ink-primary)]">
              Break-Even Cost Headroom (vs ${emailCost.toFixed(3)})
            </p>
            {[
              {
                label: "Mens E-Mail",
                be: econMetrics.mens.breakEvenCost,
                color: chartColors.mens,
              },
              {
                label: "Womens E-Mail",
                be: econMetrics.womens.breakEvenCost,
                color: chartColors.womens,
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1 text-xs">
                <div className="flex justify-between tabular-nums">
                  <span className="text-[var(--app-ink-secondary)]">{row.label}</span>
                  <span className="font-medium text-[var(--app-ink-primary)]">
                    ${row.be.toFixed(3)} / email
                  </span>
                </div>
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-[var(--app-bg)]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, (row.be / maxBreakEvenBar) * 100)}%`,
                      backgroundColor: row.color,
                    }}
                  />
                  <div
                    className="absolute top-0 h-full w-0.5 bg-[var(--app-alert)]"
                    style={{
                      left: `${Math.min(99, (emailCost / maxBreakEvenBar) * 100)}%`,
                    }}
                    title={`Assumed delivery cost: $${emailCost.toFixed(3)}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Mens E-Mail Incremental Profit Bridge (USD)
          </h3>
          <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
            Decomposition from incremental revenue through product cost and delivery cost to net
            profit
          </p>
          <EChart option={econBridgeOption} height={310} />
        </div>
      </div>

      {/* Layer 3: Sortable Scenario Matrix with Cross-Page Drill-Through */}
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[var(--app-ink-primary)]">
          Scenario Comparison Matrix
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--app-border)] bg-[var(--app-bg)]">
                <SortableTh label="Scenario" sortKey="scenario" activeSort={sort} onSort={handleSort} />
                <SortableTh label="Campaign" sortKey="arm" activeSort={sort} onSort={handleSort} />
                <SortableTh label="Cost / Email" sortKey="emailCost" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Margin" sortKey="margin" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Inc. Revenue" sortKey="incRev" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Net Profit" sortKey="incProfit" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="ROI" sortKey="roi" activeSort={sort} onSort={handleSort} align="right" />
                <SortableTh label="Max Cost" sortKey="breakEvenCost" activeSort={sort} onSort={handleSort} align="right" />
                <th className="px-3 py-2.5 text-right text-xs font-medium text-[var(--app-ink-secondary)]">
                  Explore
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--app-border)] text-xs tabular-nums">
              {scenarioRows.map((r) => (
                <tr key={r.id} className="hover:bg-[var(--app-bg)]">
                  <td className="px-3 py-2.5 capitalize font-medium text-[var(--app-ink-primary)]">
                    {r.scenario}
                  </td>
                  <td className="px-3 py-2.5 text-[var(--app-ink-secondary)]">{r.arm}</td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    ${r.emailCost.toFixed(3)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {Math.round(r.margin * 100)}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {fmtUsd(r.incRev, 0)}
                  </td>
                  <td
                    className="px-3 py-2.5 text-right font-medium"
                    style={{ color: r.incProfit > 0 ? "var(--app-good)" : "var(--app-alert)" }}
                  >
                    {fmtUsd(r.incProfit, 0)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-secondary)]">
                    {(r.roi * 100).toFixed(0)}%
                  </td>
                  <td className="px-3 py-2.5 text-right text-[var(--app-ink-muted)]">
                    ${r.breakEvenCost.toFixed(3)}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onDrillToSegments(r.arm)}
                      className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] px-2 py-1 text-xs font-medium text-[var(--app-accent)] hover:bg-[var(--app-bg)]"
                    >
                      Segments
                    </button>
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
