import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import EChart from "./components/EChart.jsx";

const ARM_COLORS = {
  "Mens E-Mail": "#1d4ed8",
  "Womens E-Mail": "#0f766e",
  "No E-Mail": "#64748b",
};

const TABS = [
  { id: "overview", label: "Executive Overview", icon: BarChart3 },
  { id: "performance", label: "Experiment Performance", icon: Activity },
  { id: "segments", label: "Customer Response (HTE)", icon: Users },
  { id: "economics", label: "Business Impact Simulator", icon: SlidersHorizontal },
];

const DIMENSIONS = [
  { value: "prior_category_preference", label: "Prior category preference" },
  { value: "history_tier", label: "Historical spend tier" },
  { value: "recency_bucket", label: "Recency bucket" },
  { value: "customer_tenure", label: "Customer tenure (Newbie vs Existing)" },
  { value: "channel", label: "Acquisition channel" },
  { value: "zip_code", label: "Geography (Zip code)" },
];

function fmtUsd(val, digits = 2) {
  const sign = val < 0 ? "-" : "";
  return `${sign}$${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

function fmtPct(val, digits = 2) {
  return `${(val * 100).toFixed(digits)}%`;
}

function fmtP(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "n/a";
  if (val < 0.0001) return "< 0.0001";
  return val.toFixed(4);
}

function buildForestPlotOption(rows, xLabel, color) {
  const categories = rows.map((r) => r.label);
  const customData = rows.map((r, idx) => [idx, r.low, r.est, r.high]);

  return {
    tooltip: {
      trigger: "item",
      formatter: (params) => {
        const idx = params.data[0];
        const r = rows[idx];
        return [
          `<strong>${r.label}</strong>`,
          `Spend ATE: ${r.est >= 0 ? "+" : ""}${fmtUsd(r.est, 3)}`,
          `95% CI: [${fmtUsd(r.low, 3)}, ${fmtUsd(r.high, 3)}]`,
        ].join("<br/>");
      },
    },
    grid: { left: 210, right: 32, top: 20, bottom: 48 },
    xAxis: {
      type: "value",
      name: xLabel,
      nameLocation: "middle",
      nameGap: 30,
      splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
      axisLabel: { color: "#475569", formatter: (v) => `$${v.toFixed(2)}` },
    },
    yAxis: {
      type: "category",
      data: categories,
      axisLine: { lineStyle: { color: "#cbd5e1" } },
      axisLabel: { color: "#0f172a", fontSize: 12 },
    },
    series: [
      {
        type: "custom",
        name: "95% CI",
        renderItem: (params, api) => {
          const yIdx = api.value(0);
          const low = api.coord([api.value(1), yIdx]);
          const mid = api.coord([api.value(2), yIdx]);
          const high = api.coord([api.value(3), yIdx]);
          const cap = 6;
          return {
            type: "group",
            children: [
              {
                type: "line",
                shape: { x1: low[0], y1: low[1], x2: high[0], y2: high[1] },
                style: { stroke: "#334155", lineWidth: 2 },
              },
              {
                type: "line",
                shape: { x1: low[0], y1: low[1] - cap, x2: low[0], y2: low[1] + cap },
                style: { stroke: "#334155", lineWidth: 2 },
              },
              {
                type: "line",
                shape: { x1: high[0], y1: high[1] - cap, x2: high[0], y2: high[1] + cap },
                style: { stroke: "#334155", lineWidth: 2 },
              },
              {
                type: "circle",
                shape: { cx: mid[0], cy: mid[1], r: 5.5 },
                style: { fill: color, stroke: "#ffffff", lineWidth: 1.5 },
              },
            ],
          };
        },
        data: customData,
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: "#dc2626", type: "dashed", width: 1.5 },
          label: { formatter: "Null ($0)", color: "#dc2626" },
          data: [{ xAxis: 0 }],
        },
      },
    ],
  };
}

export default function App() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const [segArm, setSegArm] = useState("Mens E-Mail");
  const [segDim, setSegDim] = useState("prior_category_preference");

  const [activePreset, setActivePreset] = useState("base_case");
  const [audience, setAudience] = useState(100000);
  const [emailCost, setEmailCost] = useState(0.01);
  const [marginPct, setMarginPct] = useState(35);

  useEffect(() => {
    fetch("/api/dashboard-data")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => setData(json))
      .catch((err) => setError(err.message));
  }, []);

  const mensSpend = useMemo(
    () =>
      data?.inference.find(
        (r) => r.contrast_id === "mens_vs_control" && r.outcome === "spend"
      ),
    [data]
  );
  const womensSpend = useMemo(
    () =>
      data?.inference.find(
        (r) => r.contrast_id === "womens_vs_control" && r.outcome === "spend"
      ),
    [data]
  );

  const overviewSpendOption = useMemo(() => {
    if (!data) return null;
    const arms = data.overview.map((r) => r.treatment_arm);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => fmtUsd(v, 4),
      },
      grid: { left: 56, right: 20, top: 24, bottom: 40 },
      xAxis: {
        type: "category",
        data: arms,
        axisLabel: { color: "#0f172a" },
      },
      yAxis: {
        type: "value",
        name: "USD / customer",
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: { color: "#475569", formatter: (v) => `$${v.toFixed(2)}` },
      },
      series: [
        {
          type: "bar",
          barWidth: "46%",
          data: data.overview.map((r) => ({
            value: Number(r.average_spend.toFixed(4)),
            itemStyle: {
              color: ARM_COLORS[r.treatment_arm] || "#1d4ed8",
              borderRadius: [5, 5, 0, 0],
            },
          })),
          label: {
            show: true,
            position: "top",
            color: "#0f172a",
            fontWeight: 600,
            formatter: (p) => fmtUsd(p.value, 2),
          },
        },
      ],
    };
  }, [data]);

  const overviewFunnelOption = useMemo(() => {
    if (!data) return null;
    const arms = data.overview.map((r) => r.treatment_arm);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => `${v.toFixed(2)}%`,
      },
      legend: { top: 0, textStyle: { color: "#334155" } },
      grid: { left: 52, right: 20, top: 36, bottom: 40 },
      xAxis: { type: "category", data: arms, axisLabel: { color: "#0f172a" } },
      yAxis: {
        type: "value",
        name: "Rate (%)",
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: { color: "#475569", formatter: (v) => `${v}%` },
      },
      series: [
        {
          name: "Visit Rate (%)",
          type: "bar",
          data: data.overview.map((r) => Number((r.visit_rate * 100).toFixed(2))),
          itemStyle: { color: "#1d4ed8", borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Conversion Rate (%)",
          type: "bar",
          data: data.overview.map((r) => Number((r.conversion_rate * 100).toFixed(2))),
          itemStyle: { color: "#0f766e", borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [data]);

  const perfForestOption = useMemo(() => {
    if (!data) return null;
    const spendRows = data.inference
      .filter((r) => r.outcome === "spend")
      .map((r) => ({
        label: `${r.treatment_arm} vs ${r.control_arm}`,
        low: r.ci_lower_95,
        est: r.absolute_lift,
        high: r.ci_upper_95,
      }));
    return buildForestPlotOption(
      spendRows,
      "Spend ATE per customer (USD, 95% CI)",
      "#1d4ed8"
    );
  }, [data]);

  const filteredSegments = useMemo(() => {
    if (!data) return [];
    return data.segments
      .filter((r) => r.treatment_arm === segArm && r.segment_dimension === segDim)
      .sort((a, b) => a.spend_ate - b.spend_ate);
  }, [data, segArm, segDim]);

  const currentInteraction = useMemo(() => {
    if (!data) return null;
    return data.interactions.find(
      (r) => r.treatment_arm === segArm && r.segment_dimension === segDim
    );
  }, [data, segArm, segDim]);

  const segmentForestOption = useMemo(() => {
    if (!filteredSegments.length) return null;
    const rows = filteredSegments.map((r) => ({
      label: r.segment_value,
      low: r.spend_ci_lower_95,
      est: r.spend_ate,
      high: r.spend_ci_upper_95,
    }));
    return buildForestPlotOption(
      rows,
      "Segment Spend ATE (USD, 95% CI)",
      ARM_COLORS[segArm] || "#1d4ed8"
    );
  }, [filteredSegments, segArm]);

  const econMetrics = useMemo(() => {
    if (!mensSpend || !womensSpend) return null;
    const margin = marginPct / 100;
    const compute = (ate) => {
      const campaignCost = audience * emailCost;
      const incRev = audience * ate;
      const incContrib = incRev * margin;
      const incProfit = incContrib - campaignCost;
      const roi = campaignCost > 0 ? incProfit / campaignCost : 0;
      const breakEvenCost = ate * margin;
      return { campaignCost, incRev, incContrib, incProfit, roi, breakEvenCost };
    };
    return { mens: compute(mensSpend.absolute_lift), womens: compute(womensSpend.absolute_lift) };
  }, [mensSpend, womensSpend, audience, emailCost, marginPct]);

  const econChartOption = useMemo(() => {
    if (!econMetrics) return null;
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => fmtUsd(v, 0),
      },
      legend: { top: 0, textStyle: { color: "#334155" } },
      grid: { left: 78, right: 20, top: 38, bottom: 44 },
      xAxis: {
        type: "category",
        data: [
          "Incremental Revenue",
          "Incremental Contribution",
          "Campaign Cost",
          "Incremental Profit",
        ],
        axisLabel: { color: "#0f172a", interval: 0 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: {
          color: "#475569",
          formatter: (v) => `$${(v / 1000).toFixed(0)}k`,
        },
      },
      series: [
        {
          name: "Mens E-Mail",
          type: "bar",
          data: [
            econMetrics.mens.incRev,
            econMetrics.mens.incContrib,
            econMetrics.mens.campaignCost,
            econMetrics.mens.incProfit,
          ].map((v) => Math.round(v)),
          itemStyle: { color: ARM_COLORS["Mens E-Mail"], borderRadius: [4, 4, 0, 0] },
        },
        {
          name: "Womens E-Mail",
          type: "bar",
          data: [
            econMetrics.womens.incRev,
            econMetrics.womens.incContrib,
            econMetrics.womens.campaignCost,
            econMetrics.womens.incProfit,
          ].map((v) => Math.round(v)),
          itemStyle: { color: ARM_COLORS["Womens E-Mail"], borderRadius: [4, 4, 0, 0] },
        },
      ],
    };
  }, [econMetrics]);

  const applyPreset = (name) => {
    if (!data) return;
    const sc = data.economic_assumptions.scenarios.find((s) => s.name === name);
    if (!sc) return;
    setActivePreset(name);
    setAudience(sc.target_audience);
    setEmailCost(sc.email_cost_per_customer);
    setMarginPct(Math.round(sc.contribution_margin * 100));
  };

  if (error) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <div className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-900">
          <h2 className="text-base font-semibold">Unable to load dashboard data</h2>
          <p className="mt-1 text-sm">
            Confirm the DuckDB API server is running on port 8050 (`uv run after-the-send
            dashboard`). Error: {error}
          </p>
        </div>
      </div>
    );
  }

  if (!data || !mensSpend || !womensSpend || !econMetrics) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading Hillstrom experiment analytics from DuckDB...
      </div>
    );
  }

  const controlArm = data.overview.find((r) => r.treatment_arm === "No E-Mail");

  return (
    <div className="min-h-screen bg-[#f7f9fb] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className="h-9 w-3 rounded-sm bg-gradient-to-b from-blue-700 to-teal-700"
              aria-hidden="true"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                After the Send
              </h1>
              <p className="text-xs text-slate-500">
                Marketing Experimentation &amp; Incrementality Decision Desk
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 tabular-nums">
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
            <span>
              Quality gate: {data.validity.overall_status} | n=
              {data.validity.row_count.toLocaleString()} | SRM p=
              {data.validity.srm_p_value.toFixed(4)} | max|SMD|=
              {data.validity.max_abs_smd.toFixed(4)}
            </span>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-6" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-7">
        {activeTab === "overview" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Did the email campaign actually generate incremental revenue?
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Observed Intention-to-Treat (ITT) outcomes across 64,000 randomized retail
                customers over a 14-day window. All spend averages include zero-spend customers to
                prevent post-treatment selection bias.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Mens E-Mail spend ATE</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  +{fmtUsd(mensSpend.absolute_lift, 4)}
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-700 tabular-nums">
                  +{(mensSpend.relative_lift * 100).toFixed(1)}% vs control (Holm p{" "}
                  {fmtP(mensSpend.p_value_holm_primary)})
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Womens E-Mail spend ATE</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  +{fmtUsd(womensSpend.absolute_lift, 4)}
                </p>
                <p className="mt-1 text-xs font-semibold text-emerald-700 tabular-nums">
                  +{(womensSpend.relative_lift * 100).toFixed(1)}% vs control (Holm p{" "}
                  {fmtP(womensSpend.p_value_holm_primary)})
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Control baseline spend</p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {fmtUsd(controlArm.average_spend, 4)}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Visit {fmtPct(controlArm.visit_rate)} | Conversion{" "}
                  {fmtPct(controlArm.conversion_rate)}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">
                  Base-case Mens profit (100K)
                </p>
                <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                  {fmtUsd(100000 * mensSpend.absolute_lift * 0.35 - 1000, 0)}
                </p>
                <p className="mt-1 text-xs text-amber-700">
                  Assumption: $0.01/email, 35% margin
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <article className="rounded-md border border-slate-200 border-l-4 border-l-blue-700 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">Statistical significance</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Both Mens E-Mail (Holm p {fmtP(mensSpend.p_value_holm_primary)}) and Womens
                  E-Mail (Holm p {fmtP(womensSpend.p_value_holm_primary)}) reject H0 on spend per
                  randomized customer at alpha=0.05.
                </p>
              </article>

              <article className="rounded-md border border-slate-200 border-l-4 border-l-teal-700 bg-white p-4">
                <h3 className="text-sm font-bold text-slate-900">Practical significance</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  Mens E-Mail lifts average spend by +{fmtUsd(mensSpend.absolute_lift, 2)} (+
                  {(mensSpend.relative_lift * 100).toFixed(1)}%) and conversion by +0.68 pp;
                  Womens E-Mail lifts spend by +{fmtUsd(womensSpend.absolute_lift, 2)} (+
                  {(womensSpend.relative_lift * 100).toFixed(1)}%).
                </p>
              </article>

              <article className="rounded-md border border-amber-200 border-l-4 border-l-amber-600 bg-amber-50 p-4">
                <h3 className="text-sm font-bold text-amber-950">
                  Economic significance (assumption-driven)
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  At 100K customers ($0.01/email, 35% margin), projected incremental profit is{" "}
                  {fmtUsd(100000 * mensSpend.absolute_lift * 0.35 - 1000, 0)} (Mens) and{" "}
                  {fmtUsd(100000 * womensSpend.absolute_lift * 0.35 - 1000, 0)} (Womens).
                </p>
              </article>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Average spend per randomized customer (USD)
                </h3>
                <p className="mb-3 text-xs text-slate-500">
                  Primary Overall Evaluation Criterion (OEC)
                </p>
                <EChart option={overviewSpendOption} height={320} />
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">
                  Funnel rates by treatment arm (%)
                </h3>
                <p className="mb-3 text-xs text-slate-500">
                  Diagnostic visit rate and secondary conversion rate
                </p>
                <EChart option={overviewFunnelOption} height={320} />
              </div>
            </div>
          </section>
        )}

        {activeTab === "performance" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Confirmatory statistical inference
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Welch's t-test for spend per customer and two-proportion z-tests for visit and
                conversion rates, with Holm-Bonferroni correction across the two planned primary
                contrasts against No E-Mail control.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Spend ATE forest plot with 95% confidence intervals
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Intervals completely to the right of $0 indicate positive incremental spend
              </p>
              <EChart option={perfForestOption} height={300} />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Complete inference table (all planned contrasts)
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Point estimates, 95% CIs, raw p-values, and Holm-Bonferroni adjusted p-values
              </p>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-3 py-2.5">Contrast</th>
                      <th className="px-3 py-2.5">Outcome</th>
                      <th className="px-3 py-2.5 text-right">Treatment</th>
                      <th className="px-3 py-2.5 text-right">Control</th>
                      <th className="px-3 py-2.5 text-right">Abs. Lift</th>
                      <th className="px-3 py-2.5 text-right">Rel. Lift</th>
                      <th className="px-3 py-2.5 text-right">95% CI</th>
                      <th className="px-3 py-2.5 text-right">Raw p</th>
                      <th className="px-3 py-2.5 text-right">Holm p</th>
                      <th className="px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {data.inference.map((r) => {
                      const isSpend = r.outcome === "spend";
                      const fmtVal = (v) => (isSpend ? fmtUsd(v, 4) : fmtPct(v, 2));
                      return (
                        <tr key={`${r.contrast_id}-${r.outcome}`} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {r.treatment_arm} vs {r.control_arm}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-xs text-slate-600">
                            {r.outcome}
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.treatment_metric)}</td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.control_metric)}</td>
                          <td className="px-3 py-2.5 text-right font-semibold">
                            {r.absolute_lift >= 0 ? "+" : ""}
                            {fmtVal(r.absolute_lift)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {r.relative_lift >= 0 ? "+" : ""}
                            {(r.relative_lift * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right text-xs text-slate-600">
                            [{fmtVal(r.ci_lower_95)}, {fmtVal(r.ci_upper_95)}]
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtP(r.p_value)}</td>
                          <td className="px-3 py-2.5 text-right">
                            {r.contrast_tier === "primary"
                              ? fmtP(r.p_value_holm_primary)
                              : "secondary"}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                r.statistically_significant_05
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {r.statistically_significant_05 ? "Significant" : "Not significant"}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === "segments" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Heterogeneous treatment effects by customer segment
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Exploratory subgroup lift paired with formal HC3-robust OLS interaction Wald tests
                (H05). Inspect confidence intervals and interaction p-values before narrowing
                targeting policies.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                Campaign arm
                <select
                  value={segArm}
                  onChange={(e) => setSegArm(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  <option value="Mens E-Mail">Mens E-Mail vs No E-Mail</option>
                  <option value="Womens E-Mail">Womens E-Mail vs No E-Mail</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
                Segment dimension
                <select
                  value={segDim}
                  onChange={(e) => setSegDim(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  {DIMENSIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              {currentInteraction && (
                <div className="ml-auto rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 tabular-nums">
                  H05 Spend interaction Wald p={fmtP(currentInteraction.p_value)} (BH p=
                  {fmtP(currentInteraction.p_value_bh)})
                </div>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-bold text-slate-900">
                Segment spend ATE with 95% confidence intervals
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Exploratory subgroup estimates (Benjamini-Hochberg adjusted p-values shown below)
              </p>
              <EChart option={segmentForestOption} height={320} />
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">Segment detail table</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-3 py-2.5">Segment</th>
                      <th className="px-3 py-2.5 text-right">Treat n</th>
                      <th className="px-3 py-2.5 text-right">Control n</th>
                      <th className="px-3 py-2.5 text-right">Conv. Lift</th>
                      <th className="px-3 py-2.5 text-right">Spend ATE</th>
                      <th className="px-3 py-2.5 text-right">95% CI</th>
                      <th className="px-3 py-2.5 text-right">BH p-value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 tabular-nums">
                    {[...filteredSegments].reverse().map((r) => (
                      <tr key={r.segment_value} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {r.segment_value}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {r.n_treatment.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right">{r.n_control.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right">
                          {r.conversion_lift >= 0 ? "+" : ""}
                          {fmtPct(r.conversion_lift, 2)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-semibold">
                          {r.spend_ate >= 0 ? "+" : ""}
                          {fmtUsd(r.spend_ate, 3)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-xs text-slate-600">
                          [{fmtUsd(r.spend_ci_lower_95, 2)}, {fmtUsd(r.spend_ci_upper_95, 2)}]
                        </td>
                        <td className="px-3 py-2.5 text-right">{fmtP(r.spend_p_value_bh)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === "economics" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Scenario-based economic impact simulator
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                The Hillstrom dataset does not include actual email delivery costs or product
                COGS. Adjust the explicit business assumptions below to test profit resilience and
                break-even thresholds.
              </p>
            </div>

            <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Explicit assumptions notice:</strong> Target audience, email cost per
              customer, and contribution margin are configurable business inputs, not observed
              dataset columns.
            </div>

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
              <aside className="rounded-lg border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-bold text-slate-900">Scenario parameters</h3>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {[
                    { id: "conservative", label: "Conservative" },
                    { id: "base_case", label: "Base case" },
                    { id: "optimistic", label: "Optimistic" },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors ${
                        activePreset === p.id
                          ? "border-blue-700 bg-blue-700 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="mt-5 space-y-5">
                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <label htmlFor="aud-slider" className="font-medium text-slate-600">
                        Target audience
                      </label>
                      <strong className="tabular-nums text-slate-900">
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
                      className="w-full accent-blue-700"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <label htmlFor="cost-slider" className="font-medium text-slate-600">
                        Email cost per customer ($)
                      </label>
                      <strong className="tabular-nums text-slate-900">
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
                      className="w-full accent-blue-700"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <label htmlFor="margin-slider" className="font-medium text-slate-600">
                        Contribution margin (%)
                      </label>
                      <strong className="tabular-nums text-slate-900">{marginPct}%</strong>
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
                      className="w-full accent-blue-700"
                    />
                  </div>
                </div>
              </aside>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Mens E-Mail incremental profit
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {fmtUsd(econMetrics.mens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1 text-xs font-semibold tabular-nums ${
                        econMetrics.mens.incProfit > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      ROI {(econMetrics.mens.roi * 100).toFixed(0)}% | Break-even cost{" "}
                      {fmtUsd(econMetrics.mens.breakEvenCost, 3)}/email
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Womens E-Mail incremental profit
                    </p>
                    <p className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {fmtUsd(econMetrics.womens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1 text-xs font-semibold tabular-nums ${
                        econMetrics.womens.incProfit > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      ROI {(econMetrics.womens.roi * 100).toFixed(0)}% | Break-even cost{" "}
                      {fmtUsd(econMetrics.womens.breakEvenCost, 3)}/email
                    </p>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-bold text-slate-900">
                    Projected incremental revenue, contribution, and profit (USD)
                  </h3>
                  <p className="mb-3 text-xs text-slate-500">
                    Live comparison of Mens E-Mail vs Womens E-Mail under selected assumptions
                  </p>
                  <EChart option={econChartOption} height={330} />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto max-w-7xl border-t border-slate-200 px-6 py-5 text-xs text-slate-500">
        After the Send (DA04) | Local-first DuckDB + React/Vite + Tailwind + ECharts | Hillstrom
        Email Analytics Challenge (64,000 customers)
      </footer>
    </div>
  );
}
