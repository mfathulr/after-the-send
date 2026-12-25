import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import EChart from "./components/EChart.jsx";

const ARM_COLORS = {
  "Mens E-Mail": "#1d4ed8",
  "Womens E-Mail": "#0f766e",
  "No E-Mail": "#64748b",
};

const TABS = [
  { id: "overview", label: "Executive Overview" },
  { id: "performance", label: "Experiment Performance" },
  { id: "segments", label: "Customer Response (HTE)" },
  { id: "economics", label: "Business Impact Simulator" },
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

function fmtPct(val, digits = 1) {
  return `${(val * 100).toFixed(digits)}%`;
}

function fmtPp(val, digits = 2) {
  return `${val >= 0 ? "+" : ""}${(val * 100).toFixed(digits)} pp`;
}

function fmtP(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "n/a";
  if (val < 0.0001) return "< 0.0001";
  return val.toFixed(4);
}

function buildForestPlotOption(rows, xLabel, color, unit = "usd", isCompact = false) {
  const categories = rows.map((r) => r.label);
  const scale = unit === "pp" ? 100 : 1;
  const customData = rows.map((r, idx) => [idx, r.low * scale, r.est * scale, r.high * scale]);

  const formatTick = (v) => (unit === "pp" ? `${v.toFixed(1)} pp` : `$${v.toFixed(2)}`);
  const formatVal = (v) => (unit === "pp" ? `${v >= 0 ? "+" : ""}${v.toFixed(2)} pp` : `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}`);

  return {
    tooltip: {
      trigger: "item",
      formatter: (params) => {
        const idx = params.data[0];
        const r = rows[idx];
        return [
          `<strong>${r.label}</strong>`,
          `Point estimate: ${formatVal(r.est * scale)}`,
          `95% CI: [${formatVal(r.low * scale)}, ${formatVal(r.high * scale)}]`,
        ].join("<br/>");
      },
    },
    grid: { left: isCompact ? 120 : 204, right: 24, top: 20, bottom: 48 },
    xAxis: {
      type: "value",
      name: xLabel,
      nameLocation: "middle",
      nameGap: 30,
      splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: "#475569", fontSize: isCompact ? 10 : 11, formatter: formatTick },
    },
    yAxis: {
      type: "category",
      data: categories,
      axisLine: { lineStyle: { color: "#cbd5e1" } },
      axisTick: { show: false },
      axisLabel: {
        color: "#0f172a",
        fontSize: isCompact ? 10 : 12,
        width: isCompact ? 105 : 190,
        overflow: "truncate",
      },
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
          const cap = 5;
          return {
            type: "group",
            children: [
              {
                type: "line",
                shape: { x1: low[0], y1: low[1], x2: high[0], y2: high[1] },
                style: { stroke: "#475569", lineWidth: 1.75 },
              },
              {
                type: "line",
                shape: { x1: low[0], y1: low[1] - cap, x2: low[0], y2: low[1] + cap },
                style: { stroke: "#475569", lineWidth: 1.75 },
              },
              {
                type: "line",
                shape: { x1: high[0], y1: high[1] - cap, x2: high[0], y2: high[1] + cap },
                style: { stroke: "#475569", lineWidth: 1.75 },
              },
              {
                type: "circle",
                shape: { cx: mid[0], cy: mid[1], r: 5 },
                style: { fill: color, stroke: "#ffffff", lineWidth: 1.5 },
              },
            ],
          };
        },
        data: customData,
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: "#b91c1c", type: "dashed", width: 1.25 },
          label: { formatter: "Null (0)", color: "#b91c1c", fontSize: 11 },
          data: [{ xAxis: 0 }],
        },
      },
    ],
  };
}

function StatusBadge({ severity, label }) {
  if (severity === "priority") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
        <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (severity === "exception") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-medium text-red-800">
        <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  if (severity === "monitor") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-900">
        <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [dataSourceLabel, setDataSourceLabel] = useState("Live DuckDB API");
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");
  const [isCompact, setIsCompact] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  const [watchlistFilter, setWatchlistFilter] = useState("all");
  const [priorityThreshold, setPriorityThreshold] = useState(0.85);
  const [perfMetric, setPerfMetric] = useState("spend");
  const [segArm, setSegArm] = useState("Mens E-Mail");
  const [segDim, setSegDim] = useState("prior_category_preference");

  const [activePreset, setActivePreset] = useState("base_case");
  const [audience, setAudience] = useState(100000);
  const [emailCost, setEmailCost] = useState(0.01);
  const [marginPct, setMarginPct] = useState(35);

  useEffect(() => {
    const onResize = () => setIsCompact(window.innerWidth < 640);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/dashboard-data");
        if (!res.ok) throw new Error("API unavailable");
        const json = await res.json();
        if (!cancelled) {
          setData(json);
          setDataSourceLabel("Live DuckDB API");
        }
      } catch {
        try {
          const fallback = await fetch("./dashboard-data.json");
          if (!fallback.ok) throw new Error(`HTTP ${fallback.status}`);
          const json = await fallback.json();
          if (!cancelled) {
            setData(json);
            setDataSourceLabel("Static DuckDB snapshot");
          }
        } catch (err) {
          if (!cancelled) setError(err.message);
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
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
  const headToHeadSpend = useMemo(
    () =>
      data?.inference.find(
        (r) => r.contrast_id === "mens_vs_womens" && r.outcome === "spend"
      ),
    [data]
  );

  // Layer 3 Actionable Exception & Priority Watchlist with live threshold + drill-down
  const watchlistItems = useMemo(() => {
    if (!data) return [];
    const items = [];

    data.segments.forEach((seg) => {
      if (seg.spend_ate < 0) {
        items.push({
          id: `${seg.treatment_arm}-${seg.segment_dimension}-${seg.segment_value}`,
          severity: "exception",
          statusLabel: "Negative lift",
          arm: seg.treatment_arm,
          dimension: seg.segment_dimension,
          area: `${seg.segment_dimension}: ${seg.segment_value}`,
          metric: `${fmtUsd(seg.spend_ate, 2)} (CI [${fmtUsd(seg.spend_ci_lower_95, 2)}, ${fmtUsd(seg.spend_ci_upper_95, 2)}])`,
          sample: `n=${(seg.n_treatment + seg.n_control).toLocaleString()}`,
          action: "Inspect creative fit and holdout variance before scaling",
          sortKey: 0,
        });
      } else if (seg.spend_ci_lower_95 <= 0) {
        items.push({
          id: `${seg.treatment_arm}-${seg.segment_dimension}-${seg.segment_value}`,
          severity: "monitor",
          statusLabel: "High variance",
          arm: seg.treatment_arm,
          dimension: seg.segment_dimension,
          area: `${seg.segment_dimension}: ${seg.segment_value}`,
          metric: `+${fmtUsd(seg.spend_ate, 2)} (CI crosses $0)`,
          sample: `n=${(seg.n_treatment + seg.n_control).toLocaleString()}`,
          action: "Collect larger sample or pool with broader category rule",
          sortKey: 1,
        });
      } else if (seg.spend_ate >= priorityThreshold) {
        items.push({
          id: `${seg.treatment_arm}-${seg.segment_dimension}-${seg.segment_value}`,
          severity: "priority",
          statusLabel: "Scale priority",
          arm: seg.treatment_arm,
          dimension: seg.segment_dimension,
          area: `${seg.segment_dimension}: ${seg.segment_value}`,
          metric: `+${fmtUsd(seg.spend_ate, 2)} (CI low +${fmtUsd(seg.spend_ci_lower_95, 2)})`,
          sample: `n=${(seg.n_treatment + seg.n_control).toLocaleString()}`,
          action: "Prioritize in category-matched send policy with 5-10% holdout",
          sortKey: 2,
        });
      }
    });

    items.sort((a, b) => a.sortKey - b.sortKey);
    if (watchlistFilter === "exceptions") {
      return items.filter((i) => i.severity === "exception" || i.severity === "monitor");
    }
    if (watchlistFilter === "priority") {
      return items.filter((i) => i.severity === "priority");
    }
    return items.slice(0, 12);
  }, [data, watchlistFilter, priorityThreshold]);

  const inspectFromWatchlist = (arm, dimension) => {
    setSegArm(arm);
    setSegDim(dimension);
    setActiveTab("segments");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const overviewSpendOption = useMemo(() => {
    if (!data) return null;
    const ctrl = data.overview.find((r) => r.treatment_arm === "No E-Mail");
    const arms = data.overview.map((r) => r.treatment_arm);
    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        valueFormatter: (v) => fmtUsd(v, 2),
      },
      grid: { left: isCompact ? 96 : 118, right: 44, top: 20, bottom: 40 },
      xAxis: {
        type: "value",
        name: "Average spend per randomized customer (USD)",
        nameLocation: "middle",
        nameGap: 26,
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLine: { show: false },
        axisTick: { show: false },
        axisLabel: { color: "#475569", formatter: (v) => `$${v.toFixed(2)}` },
      },
      yAxis: {
        type: "category",
        data: arms,
        inverse: true,
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: { color: "#0f172a", fontSize: isCompact ? 11 : 12, fontWeight: 500 },
      },
      series: [
        {
          type: "bar",
          barWidth: 32,
          data: data.overview.map((r) => ({
            value: Number(r.average_spend.toFixed(4)),
            itemStyle: {
              color: ARM_COLORS[r.treatment_arm] || "#1d4ed8",
              borderRadius: [0, 4, 4, 0],
            },
          })),
          label: {
            show: true,
            position: "right",
            color: "#0f172a",
            fontWeight: 500,
            formatter: (p) => fmtUsd(p.value, 2),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#64748b", type: "dashed", width: 1.25 },
            label: {
              formatter: `Control (${fmtUsd(ctrl.average_spend, 2)})`,
              color: "#475569",
              fontSize: 11,
              position: "insideEndTop",
            },
            data: [{ xAxis: ctrl.average_spend }],
          },
        },
      ],
    };
  }, [data, isCompact]);

  const perfForestOption = useMemo(() => {
    if (!data) return null;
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
        ? "Spend ATE per customer (USD, 95% CI)"
        : perfMetric === "conversion"
          ? "Conversion rate lift (percentage points, 95% CI)"
          : "Visit rate lift (percentage points, 95% CI)";
    const color = perfMetric === "spend" ? "#1d4ed8" : "#0f766e";
    return buildForestPlotOption(rows, xLabel, color, unit, isCompact);
  }, [data, perfMetric, isCompact]);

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
      ARM_COLORS[segArm] || "#1d4ed8",
      "usd",
      isCompact
    );
  }, [filteredSegments, segArm, isCompact]);

  const econMetrics = useMemo(() => {
    if (!mensSpend || !womensSpend) return null;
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
    return { mens: compute(mensSpend.absolute_lift), womens: compute(womensSpend.absolute_lift) };
  }, [mensSpend, womensSpend, audience, emailCost, marginPct]);

  // Waterfall Profit Bridge for Mens E-Mail (benchmark campaign)
  const econBridgeOption = useMemo(() => {
    if (!econMetrics) return null;
    const m = econMetrics.mens;
    const rev = Math.round(m.incRev);
    const cogs = Math.round(m.cogsDeduction);
    const contrib = Math.round(m.incContrib);
    const cost = Math.round(m.campaignCost);
    const profit = Math.round(m.incProfit);

    return {
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        formatter: (params) => {
          const item = params.find((p) => p.seriesName !== "Base" && p.value !== "-");
          if (!item) return "";
          return `<strong>${item.name}</strong><br/>${item.seriesName}: ${fmtUsd(Number(item.value), 0)}`;
        },
      },
      grid: { left: 68, right: 20, top: 24, bottom: 44 },
      xAxis: {
        type: "category",
        data: ["Incremental revenue", "COGS (1 - margin)", "Contribution", "Email cost", "Net profit"],
        axisLine: { lineStyle: { color: "#cbd5e1" } },
        axisTick: { show: false },
        axisLabel: { color: "#0f172a", interval: 0, fontSize: isCompact ? 10 : 11 },
      },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "#e2e8f0", type: "dashed" } },
        axisLabel: { color: "#475569", formatter: (v) => `$${(v / 1000).toFixed(0)}k` },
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
          name: "Positive / Total",
          type: "bar",
          stack: "bridge",
          barWidth: "48%",
          itemStyle: { color: "#1d4ed8", borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", fontSize: 11, formatter: (p) => fmtUsd(p.value, 0) },
          data: [rev, "-", contrib, "-", profit],
        },
        {
          name: "Deduction",
          type: "bar",
          stack: "bridge",
          barWidth: "48%",
          itemStyle: { color: "#94a3b8", borderRadius: [4, 4, 0, 0] },
          label: { show: true, position: "top", fontSize: 11, formatter: (p) => `-${fmtUsd(p.value, 0)}` },
          data: ["-", cogs, "-", cost, "-"],
        },
      ],
    };
  }, [econMetrics, isCompact]);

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
        <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <h2 className="text-base font-semibold">Dashboard data could not be loaded</h2>
          <p className="mt-1 text-sm">
            Start the local DuckDB server with <code>uv run after-the-send dashboard</code> or
            export a static snapshot with <code>uv run after-the-send report</code>. Detail: {error}
          </p>
        </div>
      </div>
    );
  }

  if (!data || !mensSpend || !womensSpend || !headToHeadSpend || !econMetrics) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading Hillstrom experiment diagnostics from DuckDB...
      </div>
    );
  }

  const controlArm = data.overview.find((r) => r.treatment_arm === "No E-Mail");
  const baseMensProfit = 100000 * mensSpend.absolute_lift * 0.35 - 1000;
  const maxBreakEvenBar = Math.max(econMetrics.mens.breakEvenCost, emailCost, 0.30);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-semibold text-white"
              aria-hidden="true"
            >
              AS
            </span>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                After the Send
              </h1>
              <p className="text-xs text-slate-500">
                Marketing experimentation monitoring &amp; incrementality diagnostics
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 tabular-nums">
            <span className="h-2 w-2 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>
              Validity {data.validity.overall_status} | n={data.validity.row_count.toLocaleString()} | SRM p={data.validity.srm_p_value.toFixed(4)} | max|SMD|={data.validity.max_abs_smd.toFixed(4)}
            </span>
          </div>
        </div>

        <nav
          className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-6"
          role="tablist"
          aria-label="Dashboard views"
        >
          {TABS.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(id)}
                className={`min-h-[44px] whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "border-blue-700 text-slate-900"
                    : "border-transparent text-slate-500 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-6">
        {activeTab === "overview" && (
          <section className="space-y-6">
            {/* Layer 1: Conclusion Headline + Anchored KPIs */}
            <div className="max-w-4xl">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Mens E-Mail generates +{fmtUsd(mensSpend.absolute_lift, 2)}/customer (+
                {(mensSpend.relative_lift * 100).toFixed(0)}% vs control), outperforming Womens
                E-Mail by +{fmtUsd(headToHeadSpend.absolute_lift, 2)}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Intention-to-Treat monitoring across 64,000 randomized customers over 14 days
                (zero-spend customers included in all averages).
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Mens E-Mail spend ATE</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  +{fmtUsd(mensSpend.absolute_lift, 2)}
                </p>
                <p className="mt-1.5 text-xs font-medium text-emerald-700 tabular-nums">
                  +{(mensSpend.relative_lift * 100).toFixed(0)}% vs {fmtUsd(controlArm.average_spend, 2)} control (Holm p {fmtP(mensSpend.p_value_holm_primary)})
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Womens E-Mail spend ATE</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  +{fmtUsd(womensSpend.absolute_lift, 2)}
                </p>
                <p className="mt-1.5 text-xs font-medium text-emerald-700 tabular-nums">
                  +{(womensSpend.relative_lift * 100).toFixed(0)}% vs {fmtUsd(controlArm.average_spend, 2)} control (Holm p {fmtP(womensSpend.p_value_holm_primary)})
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Organic control baseline</p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  {fmtUsd(controlArm.average_spend, 2)}
                </p>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  Visit {fmtPct(controlArm.visit_rate)} | Conversion {fmtPct(controlArm.conversion_rate, 2)}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">
                  Base-case Mens profit (100K)
                </p>
                <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                  +{fmtUsd(baseMensProfit, 0)}
                </p>
                <p className="mt-1.5 text-xs text-amber-800 tabular-nums">
                  Assumption: $0.01/email, 35% margin
                </p>
              </div>
            </div>

            {/* Layer 2: Asymmetric 7/5 Diagnostic Split */}
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
                <h3 className="text-sm font-semibold text-slate-900">
                  Both campaigns exceed the $0.65 organic baseline, led by Mens E-Mail
                </h3>
                <p className="mb-3 text-xs text-slate-500">
                  Primary Overall Evaluation Criterion (OEC): average spend per randomized customer
                </p>
                <EChart option={overviewSpendOption} height={280} />
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Funnel diagnostic &amp; decision separation
                  </h3>
                  <p className="mb-4 text-xs text-slate-500">
                    Lift is driven by higher conversion frequency, not larger buyer order size
                  </p>

                  <div className="space-y-3">
                    {data.overview.map((row) => (
                      <div key={row.treatment_arm} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-900">{row.treatment_arm}</span>
                          <span className="text-slate-600 tabular-nums">
                            Visit {fmtPct(row.visit_rate)} | Conv {fmtPct(row.conversion_rate, 2)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, row.visit_rate * 480)}%`,
                              backgroundColor: ARM_COLORS[row.treatment_arm],
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <dl className="mt-5 space-y-2.5 border-t border-slate-200 pt-4 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-slate-700">Statistical significance</dt>
                    <dd className="text-right font-medium text-emerald-700">
                      Pass (H01 &amp; H02 Holm p &lt; 0.01)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-slate-700">Practical significance</dt>
                    <dd className="text-right text-slate-600">
                      +118% (Mens) &amp; +65% (Womens) spend lift
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="font-medium text-slate-700">Economic significance</dt>
                    <dd className="text-right font-medium text-amber-800">
                      Profitable up to $0.27/email (Mens, 35% margin)
                    </dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* Layer 3: Actionable Exception & Priority Watchlist with Drill-Down */}
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Exception &amp; priority watchlist (click Inspect to drill down into HTE)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Flags negative lift, 95% CI crossing $0, or scale priority segments above your
                    selected ATE threshold
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                    <span>Scale threshold</span>
                    <select
                      value={priorityThreshold}
                      onChange={(e) => setPriorityThreshold(Number(e.target.value))}
                      className="min-h-[36px] rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-900"
                    >
                      <option value={0.5}>ATE &gt;= $0.50</option>
                      <option value={0.85}>ATE &gt;= $0.85</option>
                      <option value={1.2}>ATE &gt;= $1.20</option>
                    </select>
                  </label>

                  <div className="flex gap-1" role="group" aria-label="Watchlist filter">
                    {[
                      { id: "all", label: "All flagged" },
                      { id: "exceptions", label: "Exceptions" },
                      { id: "priority", label: "Scale priority" },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setWatchlistFilter(f.id)}
                        className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                          watchlistFilter === f.id
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {watchlistItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  No segments match this threshold filter.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Campaign</th>
                        <th className="px-3 py-2.5">Segment area</th>
                        <th className="px-3 py-2.5">Observed spend ATE</th>
                        <th className="px-3 py-2.5 text-right">Sample</th>
                        <th className="px-3 py-2.5">Drill-down</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-xs tabular-nums">
                      {watchlistItems.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5">
                            <StatusBadge severity={item.severity} label={item.statusLabel} />
                          </td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{item.arm}</td>
                          <td className="px-3 py-2.5 text-slate-700">{item.area}</td>
                          <td className="px-3 py-2.5 font-medium text-slate-900">{item.metric}</td>
                          <td className="px-3 py-2.5 text-right text-slate-500">{item.sample}</td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() => inspectFromWatchlist(item.arm, item.dimension)}
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                            >
                              Inspect segment
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === "performance" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                All three contrasts show statistically significant lift across visit, conversion,
                and spend
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Switch outcome metrics below to inspect 95% confidence intervals, and verify Welch
                parametric intervals against non-parametric bootstrap intervals.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Treatment effect forest plot (95% confidence intervals)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Vertical dashed line marks the 0 null hypothesis anchor
                  </p>
                </div>

                <div className="flex gap-1" role="group" aria-label="Outcome metric selector">
                  {[
                    { id: "spend", label: "Spend ATE ($)" },
                    { id: "conversion", label: "Conversion lift (pp)" },
                    { id: "visit", label: "Visit lift (pp)" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPerfMetric(m.id)}
                      className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                        perfMetric === m.id
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <EChart option={perfForestOption} height={280} />
            </div>

            {data.robustness && data.robustness.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Robustness cross-check: Parametric Welch vs Non-Parametric Bootstrap (Spend ATE)
                </h3>
                <p className="mb-3 text-xs text-slate-500">
                  2,000 reproducible bootstrap iterations (seed 42) verifying 95% CIs under
                  zero-inflated spend skew
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {data.robustness.map((b) => {
                    const w = data.inference.find(
                      (r) => r.contrast_id === b.contrast_id && r.outcome === "spend"
                    );
                    return (
                      <div
                        key={b.contrast_id}
                        className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs tabular-nums"
                      >
                        <p className="font-semibold text-slate-900">
                          {b.treatment_arm} vs {b.control_arm}
                        </p>
                        <p className="mt-1.5 text-slate-600">
                          Welch 95% CI: [{fmtUsd(w.ci_lower_95, 2)}, {fmtUsd(w.ci_upper_95, 2)}]
                        </p>
                        <p className="mt-0.5 font-medium text-blue-800">
                          Bootstrap 95% CI: [{fmtUsd(b.bootstrap_ci_lower_95, 2)},{" "}
                          {fmtUsd(b.bootstrap_ci_upper_95, 2)}]
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Complete inference ledger
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <th className="px-3 py-2.5">Contrast</th>
                      <th className="px-3 py-2.5">Outcome</th>
                      <th className="px-3 py-2.5 text-right">Treatment</th>
                      <th className="px-3 py-2.5 text-right">Control</th>
                      <th className="px-3 py-2.5 text-right">Abs. lift</th>
                      <th className="px-3 py-2.5 text-right">Rel. lift</th>
                      <th className="px-3 py-2.5 text-right">95% CI</th>
                      <th className="px-3 py-2.5 text-right">Raw p</th>
                      <th className="px-3 py-2.5 text-right">Holm p</th>
                      <th className="px-3 py-2.5">Decision</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs tabular-nums">
                    {data.inference.map((r) => {
                      const isSpend = r.outcome === "spend";
                      const fmtVal = (v) => (isSpend ? fmtUsd(v, 2) : fmtPct(v, 2));
                      const fmtLift = (v) => (isSpend ? `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}` : fmtPp(v, 2));
                      return (
                        <tr key={`${r.contrast_id}-${r.outcome}`} className="hover:bg-slate-50">
                          <td className="px-3 py-2.5 font-medium text-slate-900">
                            {r.treatment_arm} vs {r.control_arm}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-slate-600">{r.outcome}</td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.treatment_metric)}</td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.control_metric)}</td>
                          <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                            {fmtLift(r.absolute_lift)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {r.relative_lift >= 0 ? "+" : ""}
                            {(r.relative_lift * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2.5 text-right text-slate-600">
                            [{fmtVal(r.ci_lower_95)}, {fmtVal(r.ci_upper_95)}]
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtP(r.p_value)}</td>
                          <td className="px-3 py-2.5 text-right">
                            {r.contrast_tier === "primary"
                              ? fmtP(r.p_value_holm_primary)
                              : "secondary"}
                          </td>
                          <td className="px-3 py-2.5">
                            {r.statistically_significant_05 ? (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Significant
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                Not significant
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
        )}

        {activeTab === "segments" && (
          <section className="space-y-6">
            <div className="max-w-3xl">
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Subgroup spend lifts vary directionally, but wide CIs warrant formal interaction checks
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Filter by campaign arm and pre-treatment dimension to inspect subgroup lift against
                the H05 HC3-robust Wald interaction test.
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Campaign arm
                <select
                  value={segArm}
                  onChange={(e) => setSegArm(e.target.value)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  <option value="Mens E-Mail">Mens E-Mail vs No E-Mail</option>
                  <option value="Womens E-Mail">Womens E-Mail vs No E-Mail</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
                Segment dimension
                <select
                  value={segDim}
                  onChange={(e) => setSegDim(e.target.value)}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  {DIMENSIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              {currentInteraction && (
                <div className="ml-auto rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-medium text-slate-700 tabular-nums">
                  H05 Spend interaction Wald p={fmtP(currentInteraction.p_value)} (BH p=
                  {fmtP(currentInteraction.p_value_bh)})
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-slate-900">
                Segment spend ATE with 95% confidence intervals
              </h3>
              <p className="mb-3 text-xs text-slate-500">
                Exploratory estimates; intervals crossing $0 are flagged in the Overview watchlist
              </p>
              <EChart option={segmentForestOption} height={310} />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-900">Segment diagnostic table</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                      <th className="px-3 py-2.5">Segment</th>
                      <th className="px-3 py-2.5 text-right">Treat n</th>
                      <th className="px-3 py-2.5 text-right">Control n</th>
                      <th className="px-3 py-2.5 text-right">Conv. lift</th>
                      <th className="px-3 py-2.5 text-right">Spend ATE</th>
                      <th className="px-3 py-2.5 text-right">95% CI</th>
                      <th className="px-3 py-2.5 text-right">BH p-value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-xs tabular-nums">
                    {[...filteredSegments].reverse().map((r) => (
                      <tr key={r.segment_value} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-medium text-slate-900">
                          {r.segment_value}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {r.n_treatment.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right">{r.n_control.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right">{fmtPp(r.conversion_lift, 2)}</td>
                        <td className="px-3 py-2.5 text-right font-medium text-slate-900">
                          {r.spend_ate >= 0 ? "+" : ""}
                          {fmtUsd(r.spend_ate, 2)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-600">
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
              <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                Both campaigns remain profitable unless email cost exceeds{" "}
                {fmtUsd(econMetrics.womens.breakEvenCost, 2)}/customer
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Stress-test incremental profit and break-even thresholds under explicit cost and
                margin assumptions (not observed in the Hillstrom dataset).
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>Explicit assumptions notice:</strong> Target audience, email cost per
              customer, and contribution margin are configurable business inputs, not dataset facts.
            </div>

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
              <aside className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-slate-900">Scenario parameters</h3>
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
                      className={`min-h-[36px] rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                        activePreset === p.id
                          ? "border-slate-900 bg-slate-900 text-white"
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
                      <strong className="font-semibold tabular-nums text-slate-900">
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
                      <strong className="font-semibold tabular-nums text-slate-900">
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
                      <strong className="font-semibold tabular-nums text-slate-900">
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
                      className="w-full accent-blue-700"
                    />
                  </div>
                </div>

                {/* Break-Even Safety Margin Indicator */}
                <div className="mt-6 space-y-3 border-t border-slate-200 pt-4">
                  <p className="text-xs font-semibold text-slate-900">
                    Break-even cost headroom (vs ${emailCost.toFixed(3)} current)
                  </p>
                  {[
                    {
                      label: "Mens E-Mail",
                      be: econMetrics.mens.breakEvenCost,
                      color: ARM_COLORS["Mens E-Mail"],
                    },
                    {
                      label: "Womens E-Mail",
                      be: econMetrics.womens.breakEvenCost,
                      color: ARM_COLORS["Womens E-Mail"],
                    },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1 text-xs">
                      <div className="flex justify-between tabular-nums">
                        <span className="text-slate-600">{row.label}</span>
                        <span className="font-medium text-slate-900">
                          Max ${row.be.toFixed(3)}/email
                        </span>
                      </div>
                      <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (row.be / maxBreakEvenBar) * 100)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                        <div
                          className="absolute top-0 h-full w-0.5 bg-red-600"
                          style={{
                            left: `${Math.min(99, (emailCost / maxBreakEvenBar) * 100)}%`,
                          }}
                          title={`Current email cost: $${emailCost.toFixed(3)}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </aside>

              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Mens E-Mail incremental profit
                    </p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {fmtUsd(econMetrics.mens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1.5 text-xs font-medium tabular-nums ${
                        econMetrics.mens.incProfit > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      ROI {(econMetrics.mens.roi * 100).toFixed(0)}% | Revenue{" "}
                      {fmtUsd(econMetrics.mens.incRev, 0)}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Womens E-Mail incremental profit
                    </p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                      {fmtUsd(econMetrics.womens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1.5 text-xs font-medium tabular-nums ${
                        econMetrics.womens.incProfit > 0 ? "text-emerald-700" : "text-red-700"
                      }`}
                    >
                      ROI {(econMetrics.womens.roi * 100).toFixed(0)}% | Revenue{" "}
                      {fmtUsd(econMetrics.womens.incRev, 0)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Mens E-Mail waterfall profit bridge (USD)
                  </h3>
                  <p className="mb-3 text-xs text-slate-500">
                    Decomposing incremental revenue through COGS and email cost to net incremental
                    profit
                  </p>
                  <EChart option={econBridgeOption} height={320} />
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-6 py-5 text-xs text-slate-500">
        <span>
          After the Send (DA04) | DuckDB + React + Vite + Tailwind CSS + ECharts | Hillstrom Email
          Analytics Challenge (64,000 customers)
        </span>
        <span className="tabular-nums">Source: {dataSourceLabel}</span>
      </footer>
    </div>
  );
}
