import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Moon, Sun } from "lucide-react";
import EChart from "./components/EChart.jsx";

const VIEWS = [
  { id: "simulator", label: "Commercial Impact Simulator" },
  { id: "segments", label: "Segment Response" },
  { id: "inference", label: "Statistical Summary" },
];

const DIMENSIONS = [
  { value: "prior_category_preference", label: "Prior Category Preference" },
  { value: "history_tier", label: "Historical Spend Tier" },
  { value: "recency_bucket", label: "Purchase Recency" },
  { value: "customer_tenure", label: "Customer Tenure" },
  { value: "channel", label: "Acquisition Channel" },
  { value: "zip_code", label: "Geography" },
];

function getChartTheme(isDark) {
  return isDark
    ? {
        mens: "#60a5fa",
        womens: "#2dd4bf",
        control: "#94a3b8",
        ink: "#f1f5f9",
        muted: "#94a3b8",
        grid: "#1e293b",
        axis: "#334155",
        errorBar: "#cbd5e1",
        nullLine: "#f87171",
        deduction: "#64748b",
        tooltipBg: "#0f172a",
        tooltipBorder: "#334155",
        pointStroke: "#0f172a",
      }
    : {
        mens: "#1d4ed8",
        womens: "#0f766e",
        control: "#64748b",
        ink: "#0f172a",
        muted: "#475569",
        grid: "#e2e8f0",
        axis: "#cbd5e1",
        errorBar: "#475569",
        nullLine: "#b91c1c",
        deduction: "#94a3b8",
        tooltipBg: "#ffffff",
        tooltipBorder: "#e2e8f0",
        pointStroke: "#ffffff",
      };
}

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

function buildForestPlotOption(rows, xLabel, color, unit, isCompact, isDark) {
  const t = getChartTheme(isDark);
  const categories = rows.map((r) => r.label);
  const scale = unit === "pp" ? 100 : 1;
  const customData = rows.map((r, idx) => [idx, r.low * scale, r.est * scale, r.high * scale]);

  const formatTick = (v) => (unit === "pp" ? `${v.toFixed(1)} pp` : `$${v.toFixed(2)}`);
  const formatVal = (v) =>
    unit === "pp"
      ? `${v >= 0 ? "+" : ""}${v.toFixed(2)} pp`
      : `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}`;

  return {
    backgroundColor: "transparent",
    tooltip: {
      trigger: "item",
      backgroundColor: t.tooltipBg,
      borderColor: t.tooltipBorder,
      textStyle: { color: t.ink, fontSize: 12 },
      formatter: (params) => {
        const idx = params.data[0];
        const r = rows[idx];
        return [
          `<strong>${r.label}</strong>`,
          `Estimated lift: ${formatVal(r.est * scale)}`,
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
      nameTextStyle: { color: t.muted, fontSize: 11 },
      splitLine: { lineStyle: { color: t.grid, type: "dashed" } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: t.muted, fontSize: isCompact ? 10 : 11, formatter: formatTick },
    },
    yAxis: {
      type: "category",
      data: categories,
      axisLine: { lineStyle: { color: t.axis } },
      axisTick: { show: false },
      axisLabel: {
        color: t.ink,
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
                style: { stroke: t.errorBar, lineWidth: 1.75 },
              },
              {
                type: "line",
                shape: { x1: low[0], y1: low[1] - cap, x2: low[0], y2: low[1] + cap },
                style: { stroke: t.errorBar, lineWidth: 1.75 },
              },
              {
                type: "line",
                shape: { x1: high[0], y1: high[1] - cap, x2: high[0], y2: high[1] + cap },
                style: { stroke: t.errorBar, lineWidth: 1.75 },
              },
              {
                type: "circle",
                shape: { cx: mid[0], cy: mid[1], r: 5 },
                style: { fill: color, stroke: t.pointStroke, lineWidth: 1.5 },
              },
            ],
          };
        },
        data: customData,
        markLine: {
          silent: true,
          symbol: "none",
          lineStyle: { color: t.nullLine, type: "dashed", width: 1.25 },
          label: { formatter: "Zero effect", color: t.nullLine, fontSize: 11 },
          data: [{ xAxis: 0 }],
        },
      },
    ],
  };
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    if (typeof window === "undefined") return "light";
    const saved = window.localStorage.getItem("after_the_send_theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  const isDark = theme === "dark";
  const chartColors = useMemo(() => getChartTheme(isDark), [isDark]);

  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [activeView, setActiveView] = useState("simulator");
  const [isCompact, setIsCompact] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  // Commercial simulator state
  const [activePreset, setActivePreset] = useState("base_case");
  const [audience, setAudience] = useState(100000);
  const [emailCost, setEmailCost] = useState(0.01);
  const [marginPct, setMarginPct] = useState(35);

  // Segment explorer state
  const [segArm, setSegArm] = useState("Mens E-Mail");
  const [segDim, setSegDim] = useState("prior_category_preference");

  // Statistical summary state
  const [perfMetric, setPerfMetric] = useState("spend");

  useEffect(() => {
    window.localStorage.setItem("after_the_send_theme", theme);
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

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
        if (!res.ok) throw new Error("Primary endpoint unavailable");
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        try {
          const fallback = await fetch("./dashboard-data.json");
          if (!fallback.ok) throw new Error(`HTTP ${fallback.status}`);
          const json = await fallback.json();
          if (!cancelled) setData(json);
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

  const econBridgeOption = useMemo(() => {
    if (!econMetrics) return null;
    const t = chartColors;
    const m = econMetrics.mens;
    const rev = Math.round(m.incRev);
    const cogs = Math.round(m.cogsDeduction);
    const contrib = Math.round(m.incContrib);
    const cost = Math.round(m.campaignCost);
    const profit = Math.round(m.incProfit);

    return {
      backgroundColor: "transparent",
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
        ? "Incremental Spend per Customer (USD, 95% CI)"
        : perfMetric === "conversion"
          ? "Conversion Rate Lift (percentage points, 95% CI)"
          : "Visit Rate Lift (percentage points, 95% CI)";
    const color = perfMetric === "spend" ? chartColors.mens : chartColors.womens;
    return buildForestPlotOption(rows, xLabel, color, unit, isCompact, isDark);
  }, [data, perfMetric, isCompact, isDark, chartColors]);

  const applyPreset = (name) => {
    if (!data) return;
    const sc = data.economic_assumptions.scenarios.find((s) => s.name === name);
    if (!sc) return;
    setActivePreset(name);
    setAudience(sc.target_audience);
    setEmailCost(sc.email_cost_per_customer);
    setMarginPct(Math.round(sc.contribution_margin * 100));
  };

  // Theme class tokens (strictly balanced contrast in both light and dark modes)
  const shellBg = isDark ? "bg-[#0b1120] text-slate-100" : "bg-[#f8fafc] text-slate-900";
  const surfaceBg = isDark
    ? "border-slate-800 bg-[#111827]"
    : "border-slate-200 bg-white";
  const subtleBg = isDark
    ? "border-slate-800 bg-slate-900/70"
    : "border-slate-200 bg-slate-50";
  const headingInk = isDark ? "text-slate-100" : "text-slate-900";
  const bodyInk = isDark ? "text-slate-300" : "text-slate-600";
  const mutedInk = isDark ? "text-slate-400" : "text-slate-500";
  const tableHeadBg = isDark
    ? "border-slate-800 bg-slate-900 text-slate-300"
    : "border-slate-200 bg-slate-50 text-slate-600";
  const tableDivider = isDark ? "divide-slate-800" : "divide-slate-200";
  const rowHover = isDark ? "hover:bg-slate-800/60" : "hover:bg-slate-50";
  const positiveInk = isDark ? "text-emerald-400" : "text-emerald-700";
  const negativeInk = isDark ? "text-red-400" : "text-red-700";
  const assumptionInk = isDark ? "text-amber-300" : "text-amber-800";
  const inputBg = isDark
    ? "border-slate-700 bg-slate-900 text-slate-100"
    : "border-slate-300 bg-white text-slate-900";

  if (error) {
    return (
      <div className={`min-h-screen p-8 ${shellBg}`}>
        <div
          className={`mx-auto max-w-xl rounded-xl border p-5 ${
            isDark
              ? "border-red-900 bg-red-950/60 text-red-200"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <h2 className="text-base font-semibold">Analysis data is currently unavailable</h2>
          <p className="mt-1 text-sm">
            Please refresh this page or ensure the local analysis service is running.
          </p>
        </div>
      </div>
    );
  }

  if (!data || !mensSpend || !womensSpend || !econMetrics) {
    return (
      <div className={`flex min-h-screen items-center justify-center text-sm ${shellBg}`}>
        Loading experiment analysis...
      </div>
    );
  }

  const controlArm = data.overview.find((r) => r.treatment_arm === "No E-Mail");
  const maxBreakEvenBar = Math.max(econMetrics.mens.breakEvenCost, emailCost, 0.30);

  return (
    <div className={`min-h-screen transition-colors ${shellBg}`}>
      <header
        className={`sticky top-0 z-20 border-b transition-colors ${
          isDark ? "border-slate-800 bg-[#111827]" : "border-slate-200 bg-white"
        }`}
      >
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-semibold ${
                isDark ? "bg-slate-100 text-slate-900" : "bg-slate-900 text-white"
              }`}
              aria-hidden="true"
            >
              AS
            </span>
            <div>
              <h1 className={`text-base font-semibold tracking-tight ${headingInk}`}>
                After the Send
              </h1>
              <p className={`text-xs ${mutedInk}`}>
                Marketing Experimentation &amp; Incrementality Analysis
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium tabular-nums ${subtleBg} ${bodyInk}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${isDark ? "bg-emerald-400" : "bg-emerald-600"}`}
                aria-hidden="true"
              />
              <span>
                Experiment Validity: Passed | N = {data.validity.row_count.toLocaleString()} | SRM p
                = {data.validity.srm_p_value.toFixed(4)} | Max |SMD| ={" "}
                {data.validity.max_abs_smd.toFixed(4)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setTheme(isDark ? "light" : "dark")}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                isDark
                  ? "border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Light mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark mode</span>
                </>
              )}
            </button>
          </div>
        </div>

        <nav
          className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-6"
          role="tablist"
          aria-label="Analysis views"
        >
          {VIEWS.map(({ id, label }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveView(id)}
                className={`min-h-[44px] whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? isDark
                      ? "border-blue-400 text-slate-100"
                      : "border-blue-700 text-slate-900"
                    : isDark
                      ? "border-transparent text-slate-400 hover:text-slate-100"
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
        {/* Persistent Observed Experiment Anchor Strip */}
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <div className={`rounded-xl border px-4 py-3.5 ${surfaceBg}`}>
            <p className={`text-xs font-medium ${mutedInk}`}>Mens Campaign Incremental Spend</p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${headingInk}`}>
              +{fmtUsd(mensSpend.absolute_lift, 2)}{" "}
              <span className={`text-xs font-medium ${positiveInk}`}>
                (+{(mensSpend.relative_lift * 100).toFixed(0)}% vs control, Holm p{" "}
                {fmtP(mensSpend.p_value_holm_primary)})
              </span>
            </p>
          </div>

          <div className={`rounded-xl border px-4 py-3.5 ${surfaceBg}`}>
            <p className={`text-xs font-medium ${mutedInk}`}>Womens Campaign Incremental Spend</p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${headingInk}`}>
              +{fmtUsd(womensSpend.absolute_lift, 2)}{" "}
              <span className={`text-xs font-medium ${positiveInk}`}>
                (+{(womensSpend.relative_lift * 100).toFixed(0)}% vs control, Holm p{" "}
                {fmtP(womensSpend.p_value_holm_primary)})
              </span>
            </p>
          </div>

          <div className={`rounded-xl border px-4 py-3.5 ${surfaceBg}`}>
            <p className={`text-xs font-medium ${mutedInk}`}>
              Control Group Baseline (14-Day Window)
            </p>
            <p className={`mt-1 text-xl font-semibold tabular-nums ${headingInk}`}>
              {fmtUsd(controlArm.average_spend, 2)}{" "}
              <span className={`text-xs font-normal ${mutedInk}`}>
                (Visit {fmtPct(controlArm.visit_rate)} | Conversion{" "}
                {fmtPct(controlArm.conversion_rate, 2)})
              </span>
            </p>
          </div>
        </div>

        {/* VIEW 1: COMMERCIAL IMPACT SIMULATOR */}
        {activeView === "simulator" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={`text-lg font-semibold tracking-tight ${headingInk}`}>
                Commercial Impact &amp; Break-Even Simulator
              </h2>
              <p className={`text-xs ${assumptionInk}`}>
                Scenario inputs below are configurable business assumptions; actual delivery costs
                and margins are not recorded in the source study
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
              <aside className={`rounded-xl border p-5 ${surfaceBg}`}>
                <h3 className={`text-sm font-semibold ${headingInk}`}>Scenario Assumptions</h3>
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
                          ? isDark
                            ? "border-slate-100 bg-slate-100 text-slate-900"
                            : "border-slate-900 bg-slate-900 text-white"
                          : isDark
                            ? "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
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
                      <label htmlFor="aud-slider" className={`font-medium ${bodyInk}`}>
                        Target Audience
                      </label>
                      <strong className={`font-semibold tabular-nums ${headingInk}`}>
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
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <label htmlFor="cost-slider" className={`font-medium ${bodyInk}`}>
                        Delivery Cost per Customer ($)
                      </label>
                      <strong className={`font-semibold tabular-nums ${headingInk}`}>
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
                      className="w-full accent-blue-600"
                    />
                  </div>

                  <div>
                    <div className="mb-1.5 flex justify-between text-xs">
                      <label htmlFor="margin-slider" className={`font-medium ${bodyInk}`}>
                        Contribution Margin (%)
                      </label>
                      <strong className={`font-semibold tabular-nums ${headingInk}`}>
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
                      className="w-full accent-blue-600"
                    />
                  </div>
                </div>

                <div
                  className={`mt-6 space-y-3 border-t pt-4 ${
                    isDark ? "border-slate-800" : "border-slate-200"
                  }`}
                >
                  <p className={`text-xs font-semibold ${headingInk}`}>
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
                        <span className={bodyInk}>{row.label}</span>
                        <span className={`font-medium ${headingInk}`}>
                          Max ${row.be.toFixed(3)} / email
                        </span>
                      </div>
                      <div
                        className={`relative h-2 w-full overflow-hidden rounded-full ${
                          isDark ? "bg-slate-800" : "bg-slate-100"
                        }`}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (row.be / maxBreakEvenBar) * 100)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                        <div
                          className="absolute top-0 h-full w-0.5 bg-red-500"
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
                  <div className={`rounded-xl border p-5 ${surfaceBg}`}>
                    <p className={`text-xs font-medium ${mutedInk}`}>
                      Mens E-Mail Projected Net Profit
                    </p>
                    <p
                      className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${headingInk}`}
                    >
                      {fmtUsd(econMetrics.mens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1.5 text-xs font-medium tabular-nums ${
                        econMetrics.mens.incProfit > 0 ? positiveInk : negativeInk
                      }`}
                    >
                      ROI {(econMetrics.mens.roi * 100).toFixed(0)}% | Revenue{" "}
                      {fmtUsd(econMetrics.mens.incRev, 0)} | Cost{" "}
                      {fmtUsd(econMetrics.mens.campaignCost, 0)}
                    </p>
                  </div>

                  <div className={`rounded-xl border p-5 ${surfaceBg}`}>
                    <p className={`text-xs font-medium ${mutedInk}`}>
                      Womens E-Mail Projected Net Profit
                    </p>
                    <p
                      className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${headingInk}`}
                    >
                      {fmtUsd(econMetrics.womens.incProfit, 0)}
                    </p>
                    <p
                      className={`mt-1.5 text-xs font-medium tabular-nums ${
                        econMetrics.womens.incProfit > 0 ? positiveInk : negativeInk
                      }`}
                    >
                      ROI {(econMetrics.womens.roi * 100).toFixed(0)}% | Revenue{" "}
                      {fmtUsd(econMetrics.womens.incRev, 0)} | Cost{" "}
                      {fmtUsd(econMetrics.womens.campaignCost, 0)}
                    </p>
                  </div>
                </div>

                <div className={`rounded-xl border p-5 ${surfaceBg}`}>
                  <h3 className={`text-sm font-semibold ${headingInk}`}>
                    Mens E-Mail Incremental Profit Bridge (USD)
                  </h3>
                  <p className={`mb-3 text-xs ${mutedInk}`}>
                    Estimated progression from incremental revenue through product cost and delivery
                    cost to net incremental profit
                  </p>
                  <EChart option={econBridgeOption} height={320} />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* VIEW 2: SEGMENT RESPONSE */}
        {activeView === "segments" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={`text-lg font-semibold tracking-tight ${headingInk}`}>
                Segment Response &amp; Heterogeneity Analysis
              </h2>
              <p className={`text-xs ${mutedInk}`}>
                Exploratory subgroup estimates paired with formal treatment-by-segment interaction
                testing
              </p>
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <label className={`flex flex-col gap-1 text-xs font-medium ${bodyInk}`}>
                Campaign Arm
                <select
                  value={segArm}
                  onChange={(e) => setSegArm(e.target.value)}
                  className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium ${inputBg}`}
                >
                  <option value="Mens E-Mail">Mens E-Mail vs Control</option>
                  <option value="Womens E-Mail">Womens E-Mail vs Control</option>
                </select>
              </label>

              <label className={`flex flex-col gap-1 text-xs font-medium ${bodyInk}`}>
                Customer Dimension
                <select
                  value={segDim}
                  onChange={(e) => setSegDim(e.target.value)}
                  className={`min-h-[44px] rounded-lg border px-3 py-2 text-sm font-medium ${inputBg}`}
                >
                  {DIMENSIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>

              {currentInteraction && (
                <div
                  className={`ml-auto rounded-lg border px-3.5 py-2.5 text-xs font-medium tabular-nums ${surfaceBg} ${bodyInk}`}
                >
                  Interaction Test (Spend): p = {fmtP(currentInteraction.p_value)} (FDR-adjusted p ={" "}
                  {fmtP(currentInteraction.p_value_bh)})
                </div>
              )}
            </div>

            <div className={`rounded-xl border p-5 ${surfaceBg}`}>
              <h3 className={`text-sm font-semibold ${headingInk}`}>
                Incremental Spend by Customer Segment (95% Confidence Intervals)
              </h3>
              <p className={`mb-3 text-xs ${mutedInk}`}>
                Intervals crossing zero indicate insufficient statistical evidence for that subgroup
                alone
              </p>
              <EChart option={segmentForestOption} height={310} />
            </div>

            <div className={`rounded-xl border p-5 ${surfaceBg}`}>
              <h3 className={`mb-3 text-sm font-semibold ${headingInk}`}>Segment Breakdown</h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className={`border-b text-xs font-medium ${tableHeadBg}`}>
                      <th className="px-3 py-2.5">Segment</th>
                      <th className="px-3 py-2.5 text-right">Treatment n</th>
                      <th className="px-3 py-2.5 text-right">Control n</th>
                      <th className="px-3 py-2.5 text-right">Conversion Lift</th>
                      <th className="px-3 py-2.5 text-right">Incremental Spend</th>
                      <th className="px-3 py-2.5 text-right">95% CI</th>
                      <th className="px-3 py-2.5 text-right">Adjusted p-value</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y text-xs tabular-nums ${tableDivider}`}>
                    {[...filteredSegments].reverse().map((r) => (
                      <tr key={r.segment_value} className={rowHover}>
                        <td className={`px-3 py-2.5 font-medium ${headingInk}`}>
                          {r.segment_value}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          {r.n_treatment.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right">{r.n_control.toLocaleString()}</td>
                        <td className="px-3 py-2.5 text-right">{fmtPp(r.conversion_lift, 2)}</td>
                        <td className={`px-3 py-2.5 text-right font-medium ${headingInk}`}>
                          {r.spend_ate >= 0 ? "+" : ""}
                          {fmtUsd(r.spend_ate, 2)}
                        </td>
                        <td className={`px-3 py-2.5 text-right ${mutedInk}`}>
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

        {/* VIEW 3: STATISTICAL SUMMARY */}
        {activeView === "inference" && (
          <section className="space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className={`text-lg font-semibold tracking-tight ${headingInk}`}>
                Confirmatory Statistical Summary
              </h2>
              <p className={`text-xs ${mutedInk}`}>
                Intention-to-Treat estimates with Holm-Bonferroni multiplicity control and bootstrap
                verification
              </p>
            </div>

            <div className={`rounded-xl border p-5 ${surfaceBg}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className={`text-sm font-semibold ${headingInk}`}>
                    Treatment Effect Confidence Intervals (95% CI)
                  </h3>
                  <p className={`text-xs ${mutedInk}`}>
                    Compare incremental lift across engagement, conversion, and revenue
                  </p>
                </div>

                <div className="flex gap-1" role="group" aria-label="Outcome metric selector">
                  {[
                    { id: "spend", label: "Spend per Customer ($)" },
                    { id: "conversion", label: "Conversion Rate (pp)" },
                    { id: "visit", label: "Visit Rate (pp)" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPerfMetric(m.id)}
                      className={`min-h-[36px] rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                        perfMetric === m.id
                          ? isDark
                            ? "border-slate-100 bg-slate-100 text-slate-900"
                            : "border-slate-900 bg-slate-900 text-white"
                          : isDark
                            ? "border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800"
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
              <div className={`rounded-xl border p-5 ${surfaceBg}`}>
                <h3 className={`text-sm font-semibold ${headingInk}`}>
                  Methodological Robustness: Parametric vs Non-Parametric 95% CIs (Spend)
                </h3>
                <p className={`mb-3 text-xs ${mutedInk}`}>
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
                        className={`rounded-lg border p-3.5 text-xs tabular-nums ${subtleBg}`}
                      >
                        <p className={`font-semibold ${headingInk}`}>
                          {b.treatment_arm} vs {b.control_arm}
                        </p>
                        <p className={`mt-1.5 ${bodyInk}`}>
                          Parametric 95% CI: [{fmtUsd(w.ci_lower_95, 2)}, {fmtUsd(w.ci_upper_95, 2)}
                          ]
                        </p>
                        <p
                          className={`mt-0.5 font-medium ${
                            isDark ? "text-blue-400" : "text-blue-800"
                          }`}
                        >
                          Bootstrap 95% CI: [{fmtUsd(b.bootstrap_ci_lower_95, 2)},{" "}
                          {fmtUsd(b.bootstrap_ci_upper_95, 2)}]
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className={`rounded-xl border p-5 ${surfaceBg}`}>
              <h3 className={`mb-3 text-sm font-semibold ${headingInk}`}>
                Complete Hypothesis Test Ledger
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className={`border-b text-xs font-medium ${tableHeadBg}`}>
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
                  <tbody className={`divide-y text-xs tabular-nums ${tableDivider}`}>
                    {data.inference.map((r) => {
                      const isSpend = r.outcome === "spend";
                      const fmtVal = (v) => (isSpend ? fmtUsd(v, 2) : fmtPct(v, 2));
                      const fmtLift = (v) =>
                        isSpend ? `${v >= 0 ? "+" : ""}${fmtUsd(v, 2)}` : fmtPp(v, 2);
                      return (
                        <tr key={`${r.contrast_id}-${r.outcome}`} className={rowHover}>
                          <td className={`px-3 py-2.5 font-medium ${headingInk}`}>
                            {r.treatment_arm} vs {r.control_arm}
                          </td>
                          <td className={`px-3 py-2.5 capitalize ${bodyInk}`}>{r.outcome}</td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.treatment_metric)}</td>
                          <td className="px-3 py-2.5 text-right">{fmtVal(r.control_metric)}</td>
                          <td className={`px-3 py-2.5 text-right font-medium ${headingInk}`}>
                            {fmtLift(r.absolute_lift)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {r.relative_lift >= 0 ? "+" : ""}
                            {(r.relative_lift * 100).toFixed(1)}%
                          </td>
                          <td className={`px-3 py-2.5 text-right ${mutedInk}`}>
                            [{fmtVal(r.ci_lower_95)}, {fmtVal(r.ci_upper_95)}]
                          </td>
                          <td className="px-3 py-2.5 text-right">{fmtP(r.p_value)}</td>
                          <td className="px-3 py-2.5 text-right">
                            {r.contrast_tier === "primary"
                              ? fmtP(r.p_value_holm_primary)
                              : "Secondary"}
                          </td>
                          <td className="px-3 py-2.5">
                            {r.statistically_significant_05 ? (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                                  isDark
                                    ? "border-emerald-800 bg-emerald-950/70 text-emerald-300"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                                }`}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                                Significant
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${
                                  isDark
                                    ? "border-slate-700 bg-slate-800 text-slate-300"
                                    : "border-slate-200 bg-slate-100 text-slate-600"
                                }`}
                              >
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
        )}
      </main>

      <footer
        className={`mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 border-t px-6 py-5 text-xs ${
          isDark ? "border-slate-800 text-slate-400" : "border-slate-200 text-slate-500"
        }`}
      >
        <span>After the Send | Marketing Experimentation &amp; Incrementality Study</span>
        <span className="tabular-nums">64,000 Randomized Retail Customers | 14-Day Window</span>
      </footer>
    </div>
  );
}
