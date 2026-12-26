import { useMemo, useState } from "react";
import EChart from "../components/EChart.jsx";
import PageHeader from "../components/PageHeader.jsx";
import { fmtUsd, getChartTheme } from "../theme.js";

export default function SimulatorView({ data, mensSpend, womensSpend, isDark, isCompact }) {
  const [activePreset, setActivePreset] = useState("base_case");
  const [audience, setAudience] = useState(100000);
  const [emailCost, setEmailCost] = useState(0.01);
  const [marginPct, setMarginPct] = useState(35);

  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const econMetrics = useMemo(() => {
    const margin = marginPct / 100;
    const compute = (ate) => {
      const campaignCost = audience * emailCost;
      const incRev = audience * ate;
      const incContrib = incRev * margin;
      const cogsDeduction = incRev - incContrib;
      const incProfit = incContrib - campaignCost;
      const roi = campaignCost > 0 ? incProfit / campaignCost : 0;
      const breakEvenCost = ate * margin;
      return { campaignCost, incRev, cogsDeduction, incContrib, incProfit, roi, breakEvenCost };
    };
    return {
      mens: compute(mensSpend.absolute_lift),
      womens: compute(womensSpend.absolute_lift),
    };
  }, [mensSpend, womensSpend, audience, emailCost, marginPct]);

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
        subtitle="Scenario inputs below are configurable business assumptions; actual delivery costs and margins are not recorded in the source study"
      />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <aside className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
          <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
            Scenario Assumptions
          </h3>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {[
              { id: "conservative", label: "Conservative" },
              { id: "base_case", label: "Base Case" },
              { id: "optimistic", label: "Optimistic" },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPreset(p.id)}
                className={`min-h-[36px] rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                  activePreset === p.id
                    ? "border-[var(--app-accent)] bg-[var(--app-accent)] text-white"
                    : "border-[var(--app-border)] bg-[var(--app-bg)] text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="mt-5 space-y-5">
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
                  Delivery Cost per Customer ($)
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

          <div className="mt-6 space-y-3 border-t border-[var(--app-border)] pt-4">
            <p className="text-xs font-semibold text-[var(--app-ink-primary)]">
              Break-Even Cost Headroom (vs ${emailCost.toFixed(3)} assumed)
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
                    Max ${row.be.toFixed(3)} / email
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

        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
              <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                Mens E-Mail Projected Net Profit
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
                {fmtUsd(econMetrics.mens.incProfit, 0)}
              </p>
              <p
                className="mt-1.5 text-xs font-medium tabular-nums"
                style={{
                  color:
                    econMetrics.mens.incProfit > 0 ? "var(--app-good)" : "var(--app-alert)",
                }}
              >
                ROI {(econMetrics.mens.roi * 100).toFixed(0)}% | Revenue{" "}
                {fmtUsd(econMetrics.mens.incRev, 0)} | Cost{" "}
                {fmtUsd(econMetrics.mens.campaignCost, 0)}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
              <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                Womens E-Mail Projected Net Profit
              </p>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-[var(--app-ink-primary)]">
                {fmtUsd(econMetrics.womens.incProfit, 0)}
              </p>
              <p
                className="mt-1.5 text-xs font-medium tabular-nums"
                style={{
                  color:
                    econMetrics.womens.incProfit > 0 ? "var(--app-good)" : "var(--app-alert)",
                }}
              >
                ROI {(econMetrics.womens.roi * 100).toFixed(0)}% | Revenue{" "}
                {fmtUsd(econMetrics.womens.incRev, 0)} | Cost{" "}
                {fmtUsd(econMetrics.womens.campaignCost, 0)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
            <h3 className="text-sm font-semibold text-[var(--app-ink-primary)]">
              Mens E-Mail Incremental Profit Bridge (USD)
            </h3>
            <p className="mb-3 text-xs text-[var(--app-ink-muted)]">
              Estimated progression from incremental revenue through product cost and delivery cost
              to net incremental profit
            </p>
            <EChart option={econBridgeOption} height={320} />
          </div>
        </div>
      </div>
    </section>
  );
}
