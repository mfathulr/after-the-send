let DASHBOARD_DATA = null;

const COLORS = {
  "Mens E-Mail": "#1d4ed8",
  "Womens E-Mail": "#0f766e",
  "No E-Mail": "#64748b",
};

const PLOT_CONFIG = { responsive: true, displayModeBar: false };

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

function setupTabs() {
  const buttons = document.querySelectorAll(".tab-btn");
  const panels = document.querySelectorAll(".tab-panel");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      buttons.forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      panels.forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const target = document.getElementById(`tab-${btn.dataset.tab}`);
      if (target) target.classList.add("active");
      window.dispatchEvent(new Event("resize"));
    });
  });
}

function renderValidity(validity) {
  const el = document.getElementById("validity-strip");
  el.textContent = `Quality gate: ${validity.overall_status} | n=${validity.row_count.toLocaleString()} | SRM p=${validity.srm_p_value.toFixed(4)} | max|SMD|=${validity.max_abs_smd.toFixed(4)}`;
}

function renderOverview(data) {
  const byArm = Object.fromEntries(data.overview.map((r) => [r.treatment_arm, r]));
  const mensSpend = data.inference.find(
    (r) => r.contrast_id === "mens_vs_control" && r.outcome === "spend"
  );
  const womensSpend = data.inference.find(
    (r) => r.contrast_id === "womens_vs_control" && r.outcome === "spend"
  );
  const ctrl = byArm["No E-Mail"];

  const kpiHtml = [
    {
      label: "Mens E-Mail spend ATE",
      value: `+${fmtUsd(mensSpend.absolute_lift, 4)}`,
      delta: `+${(mensSpend.relative_lift * 100).toFixed(1)}% vs control (Holm p ${fmtP(mensSpend.p_value_holm_primary)})`,
      positive: true,
    },
    {
      label: "Womens E-Mail spend ATE",
      value: `+${fmtUsd(womensSpend.absolute_lift, 4)}`,
      delta: `+${(womensSpend.relative_lift * 100).toFixed(1)}% vs control (Holm p ${fmtP(womensSpend.p_value_holm_primary)})`,
      positive: true,
    },
    {
      label: "Control baseline spend",
      value: fmtUsd(ctrl.average_spend, 4),
      delta: `Visit ${fmtPct(ctrl.visit_rate)} | Conversion ${fmtPct(ctrl.conversion_rate)}`,
      positive: false,
    },
    {
      label: "Base-case Mens incremental profit (100K)",
      value: fmtUsd(100000 * mensSpend.absolute_lift * 0.35 - 1000, 0),
      delta: "Assumption: $0.01/email, 35% margin",
      positive: true,
    },
  ]
    .map(
      (k) => `
      <div class="kpi-card">
        <p class="kpi-label">${k.label}</p>
        <p class="kpi-value">${k.value}</p>
        <p class="kpi-delta ${k.positive ? "positive" : ""}">${k.delta}</p>
      </div>`
    )
    .join("");
  document.getElementById("overview-kpis").innerHTML = kpiHtml;

  document.getElementById("sig-statistical").textContent =
    `Both Mens E-Mail (Holm p ${fmtP(mensSpend.p_value_holm_primary)}) and Womens E-Mail (Holm p ${fmtP(womensSpend.p_value_holm_primary)}) reject H0 on spend per randomized customer at alpha=0.05.`;
  document.getElementById("sig-practical").textContent =
    `Mens E-Mail lifts average spend by +${fmtUsd(mensSpend.absolute_lift, 2)} (+${(mensSpend.relative_lift * 100).toFixed(1)}%) and conversion by +0.68 pp; Womens E-Mail lifts spend by +${fmtUsd(womensSpend.absolute_lift, 2)} (+${(womensSpend.relative_lift * 100).toFixed(1)}%).`;
  const mensProfit = 100000 * mensSpend.absolute_lift * 0.35 - 1000;
  const womensProfit = 100000 * womensSpend.absolute_lift * 0.35 - 1000;
  document.getElementById("sig-economic").textContent =
    `At 100K customers ($0.01/email, 35% margin), estimated incremental profit is ${fmtUsd(mensProfit, 0)} (Mens) and ${fmtUsd(womensProfit, 0)} (Womens).`;

  const arms = data.overview.map((r) => r.treatment_arm);
  Plotly.newPlot(
    "chart-overview-spend",
    [
      {
        type: "bar",
        x: arms,
        y: data.overview.map((r) => r.average_spend),
        marker: { color: arms.map((a) => COLORS[a]) },
        text: data.overview.map((r) => fmtUsd(r.average_spend, 2)),
        textposition: "outside",
      },
    ],
    {
      margin: { t: 20, r: 20, b: 45, l: 55 },
      yaxis: { title: "USD / customer", rangemode: "tozero", gridcolor: "#e2e8f0" },
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      font: { family: "Plus Jakarta Sans, sans-serif", color: "#0f172a" },
    },
    PLOT_CONFIG
  );

  Plotly.newPlot(
    "chart-overview-funnel",
    [
      {
        type: "bar",
        name: "Visit Rate (%)",
        x: arms,
        y: data.overview.map((r) => r.visit_rate * 100),
        marker: { color: "#1d4ed8" },
      },
      {
        type: "bar",
        name: "Conversion Rate (%)",
        x: arms,
        y: data.overview.map((r) => r.conversion_rate * 100),
        marker: { color: "#0f766e" },
      },
    ],
    {
      barmode: "group",
      margin: { t: 20, r: 20, b: 45, l: 55 },
      yaxis: { title: "Rate (%)", rangemode: "tozero", gridcolor: "#e2e8f0" },
      legend: { orientation: "h", y: 1.12 },
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      font: { family: "Plus Jakarta Sans, sans-serif", color: "#0f172a" },
    },
    PLOT_CONFIG
  );
}

function renderPerformance(data) {
  const spendRows = data.inference.filter((r) => r.outcome === "spend");
  Plotly.newPlot(
    "chart-forest-spend",
    [
      {
        type: "scatter",
        mode: "markers",
        x: spendRows.map((r) => r.absolute_lift),
        y: spendRows.map((r) => `${r.treatment_arm} vs ${r.control_arm}`),
        error_x: {
          type: "data",
          symmetric: false,
          array: spendRows.map((r) => r.ci_upper_95 - r.absolute_lift),
          arrayminus: spendRows.map((r) => r.absolute_lift - r.ci_lower_95),
          color: "#334155",
          thickness: 2,
          width: 6,
        },
        marker: { size: 11, color: "#1d4ed8" },
      },
    ],
    {
      margin: { t: 20, r: 30, b: 50, l: 210 },
      xaxis: { title: "Spend ATE per customer (USD, 95% CI)", gridcolor: "#e2e8f0" },
      shapes: [
        {
          type: "line",
          x0: 0,
          x1: 0,
          y0: -0.5,
          y1: spendRows.length - 0.5,
          line: { color: "#dc2626", width: 1.5, dash: "dash" },
        },
      ],
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      font: { family: "Plus Jakarta Sans, sans-serif", color: "#0f172a" },
    },
    PLOT_CONFIG
  );

  const tbody = document.querySelector("#table-inference tbody");
  tbody.innerHTML = data.inference
    .map((r) => {
      const isSpend = r.outcome === "spend";
      const fmtVal = (v) => (isSpend ? fmtUsd(v, 4) : fmtPct(v, 2));
      const holmText = r.contrast_tier === "primary" ? fmtP(r.p_value_holm_primary) : "secondary";
      const pill = r.statistically_significant_05
        ? '<span class="pill pill-pass">Significant</span>'
        : '<span class="pill pill-neutral">Not significant</span>';
      return `
        <tr>
          <td>${r.treatment_arm} vs ${r.control_arm}</td>
          <td><code>${r.outcome}</code></td>
          <td class="num">${fmtVal(r.treatment_metric)}</td>
          <td class="num">${fmtVal(r.control_metric)}</td>
          <td class="num">${r.absolute_lift >= 0 ? "+" : ""}${fmtVal(r.absolute_lift)}</td>
          <td class="num">${r.relative_lift >= 0 ? "+" : ""}${(r.relative_lift * 100).toFixed(1)}%</td>
          <td class="num">[${fmtVal(r.ci_lower_95)}, ${fmtVal(r.ci_upper_95)}]</td>
          <td class="num">${fmtP(r.p_value)}</td>
          <td class="num">${holmText}</td>
          <td>${pill}</td>
        </tr>`;
    })
    .join("");
}

function renderSegments(data) {
  const arm = document.getElementById("seg-arm-select").value;
  const dim = document.getElementById("seg-dim-select").value;

  const rows = data.segments
    .filter((r) => r.treatment_arm === arm && r.segment_dimension === dim)
    .sort((a, b) => a.spend_ate - b.spend_ate);

  const inter = data.interactions.find(
    (r) => r.treatment_arm === arm && r.segment_dimension === dim
  );
  const badge = document.getElementById("interaction-badge");
  if (inter) {
    badge.textContent = `H05 Spend interaction Wald p=${fmtP(inter.p_value)} (BH p=${fmtP(inter.p_value_bh)})`;
  }

  Plotly.newPlot(
    "chart-segment-hte",
    [
      {
        type: "scatter",
        mode: "markers",
        x: rows.map((r) => r.spend_ate),
        y: rows.map((r) => r.segment_value),
        error_x: {
          type: "data",
          symmetric: false,
          array: rows.map((r) => r.spend_ci_upper_95 - r.spend_ate),
          arrayminus: rows.map((r) => r.spend_ate - r.spend_ci_lower_95),
          color: "#475569",
          thickness: 2,
          width: 6,
        },
        marker: { size: 10, color: COLORS[arm] || "#1d4ed8" },
      },
    ],
    {
      margin: { t: 20, r: 30, b: 50, l: 170 },
      xaxis: { title: "Segment Spend ATE (USD, 95% CI)", gridcolor: "#e2e8f0" },
      shapes: [
        {
          type: "line",
          x0: 0,
          x1: 0,
          y0: -0.5,
          y1: Math.max(rows.length - 0.5, 0.5),
          line: { color: "#dc2626", width: 1.5, dash: "dash" },
        },
      ],
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      font: { family: "Plus Jakarta Sans, sans-serif", color: "#0f172a" },
    },
    PLOT_CONFIG
  );

  const tbody = document.querySelector("#table-segments tbody");
  tbody.innerHTML = [...rows]
    .reverse()
    .map(
      (r) => `
      <tr>
        <td>${r.segment_value}</td>
        <td class="num">${r.n_treatment.toLocaleString()}</td>
        <td class="num">${r.n_control.toLocaleString()}</td>
        <td class="num">${r.conversion_lift >= 0 ? "+" : ""}${fmtPct(r.conversion_lift, 2)}</td>
        <td class="num">${r.spend_ate >= 0 ? "+" : ""}${fmtUsd(r.spend_ate, 3)}</td>
        <td class="num">[${fmtUsd(r.spend_ci_lower_95, 2)}, ${fmtUsd(r.spend_ci_upper_95, 2)}]</td>
        <td class="num">${fmtP(r.spend_p_value_bh)}</td>
      </tr>`
    )
    .join("");
}

function renderEconomics(data) {
  const audience = Number(document.getElementById("input-audience").value);
  const costPerEmail = Number(document.getElementById("input-cost").value);
  const margin = Number(document.getElementById("input-margin").value) / 100;

  document.getElementById("val-audience").textContent = audience.toLocaleString("en-US");
  document.getElementById("val-cost").textContent = `$${costPerEmail.toFixed(3)}`;
  document.getElementById("val-margin").textContent = `${Math.round(margin * 100)}%`;

  const mensAte = data.inference.find(
    (r) => r.contrast_id === "mens_vs_control" && r.outcome === "spend"
  ).absolute_lift;
  const womensAte = data.inference.find(
    (r) => r.contrast_id === "womens_vs_control" && r.outcome === "spend"
  ).absolute_lift;

  const calc = (ate) => {
    const campaignCost = audience * costPerEmail;
    const incRev = audience * ate;
    const incContrib = incRev * margin;
    const incProfit = incContrib - campaignCost;
    const roi = campaignCost > 0 ? incProfit / campaignCost : 0;
    const breakEvenCost = ate * margin;
    return { campaignCost, incRev, incContrib, incProfit, roi, breakEvenCost };
  };

  const m = calc(mensAte);
  const w = calc(womensAte);

  document.getElementById("econ-kpis").innerHTML = [
    {
      label: "Mens E-Mail incremental profit",
      value: fmtUsd(m.incProfit, 0),
      delta: `ROI ${(m.roi * 100).toFixed(0)}% | Break-even cost ${fmtUsd(m.breakEvenCost, 3)}/email`,
      positive: m.incProfit > 0,
    },
    {
      label: "Womens E-Mail incremental profit",
      value: fmtUsd(w.incProfit, 0),
      delta: `ROI ${(w.roi * 100).toFixed(0)}% | Break-even cost ${fmtUsd(w.breakEvenCost, 3)}/email`,
      positive: w.incProfit > 0,
    },
  ]
    .map(
      (k) => `
      <div class="kpi-card">
        <p class="kpi-label">${k.label}</p>
        <p class="kpi-value">${k.value}</p>
        <p class="kpi-delta ${k.positive ? "positive" : ""}">${k.delta}</p>
      </div>`
    )
    .join("");

  const categories = ["Incremental Revenue", "Incremental Contribution", "Campaign Cost", "Incremental Profit"];
  Plotly.newPlot(
    "chart-economics",
    [
      {
        type: "bar",
        name: "Mens E-Mail",
        x: categories,
        y: [m.incRev, m.incContrib, m.campaignCost, m.incProfit],
        marker: { color: COLORS["Mens E-Mail"] },
      },
      {
        type: "bar",
        name: "Womens E-Mail",
        x: categories,
        y: [w.incRev, w.incContrib, w.campaignCost, w.incProfit],
        marker: { color: COLORS["Womens E-Mail"] },
      },
    ],
    {
      barmode: "group",
      margin: { t: 20, r: 20, b: 50, l: 70 },
      yaxis: { title: "USD", gridcolor: "#e2e8f0" },
      legend: { orientation: "h", y: 1.12 },
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      font: { family: "Plus Jakarta Sans, sans-serif", color: "#0f172a" },
    },
    PLOT_CONFIG
  );
}

function setupSimulatorControls(data) {
  const presets = Object.fromEntries(
    data.economic_assumptions.scenarios.map((s) => [s.name, s])
  );
  const presetBtns = document.querySelectorAll(".preset-btn");

  presetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      presetBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const sc = presets[btn.dataset.preset];
      if (!sc) return;
      document.getElementById("input-audience").value = sc.target_audience;
      document.getElementById("input-cost").value = sc.email_cost_per_customer;
      document.getElementById("input-margin").value = Math.round(sc.contribution_margin * 100);
      renderEconomics(data);
    });
  });

  ["input-audience", "input-cost", "input-margin"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      presetBtns.forEach((b) => b.classList.remove("active"));
      renderEconomics(data);
    });
  });
}

async function init() {
  setupTabs();
  const response = await fetch("/api/dashboard-data");
  DASHBOARD_DATA = await response.json();

  renderValidity(DASHBOARD_DATA.validity);
  renderOverview(DASHBOARD_DATA);
  renderPerformance(DASHBOARD_DATA);
  renderSegments(DASHBOARD_DATA);
  setupSimulatorControls(DASHBOARD_DATA);
  renderEconomics(DASHBOARD_DATA);

  document.getElementById("seg-arm-select").addEventListener("change", () => renderSegments(DASHBOARD_DATA));
  document.getElementById("seg-dim-select").addEventListener("change", () => renderSegments(DASHBOARD_DATA));
}

init().catch((err) => {
  document.getElementById("validity-strip").textContent = `Error loading dashboard data: ${err.message}`;
});
