export function getChartTheme(isDark) {
  return isDark
    ? {
        mens: "#60a5fa",
        womens: "#34d399",
        control: "#9da7b3",
        ink: "#e6edf3",
        muted: "#9da7b3",
        grid: "rgba(240, 246, 252, 0.08)",
        axis: "rgba(240, 246, 252, 0.16)",
        errorBar: "#cbd5e1",
        nullLine: "#f87171",
        deduction: "#64748b",
        tooltipBg: "#161b22",
        tooltipBorder: "rgba(240, 246, 252, 0.14)",
        pointStroke: "#161b22",
      }
    : {
        mens: "#1d4ed8",
        womens: "#047857",
        control: "#64748b",
        ink: "#0f172a",
        muted: "#475569",
        grid: "rgba(15, 23, 42, 0.08)",
        axis: "rgba(15, 23, 42, 0.16)",
        errorBar: "#475569",
        nullLine: "#b91c1c",
        deduction: "#94a3b8",
        tooltipBg: "#ffffff",
        tooltipBorder: "rgba(15, 23, 42, 0.12)",
        pointStroke: "#ffffff",
      };
}

export function fmtUsd(val, digits = 2) {
  const sign = val < 0 ? "-" : "";
  return `${sign}$${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}

export function fmtPct(val, digits = 1) {
  return `${(val * 100).toFixed(digits)}%`;
}

export function fmtPp(val, digits = 2) {
  return `${val >= 0 ? "+" : ""}${(val * 100).toFixed(digits)} pp`;
}

export function fmtP(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "n/a";
  if (val < 0.0001) return "< 0.0001";
  return val.toFixed(4);
}

export function buildForestPlotOption(rows, xLabel, color, unit, isCompact, isDark) {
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
    textStyle: { fontFamily: '"IBM Plex Sans", system-ui, sans-serif' },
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
