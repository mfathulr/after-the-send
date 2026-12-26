import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { BarChart3, SlidersHorizontal, Users } from "lucide-react";
import HeaderActions from "./components/HeaderActions.jsx";
import { fmtP, fmtPct, fmtUsd } from "./theme.js";

const SimulatorView = lazy(() => import("./views/SimulatorView.jsx"));
const SegmentsView = lazy(() => import("./views/SegmentsView.jsx"));
const InferenceView = lazy(() => import("./views/InferenceView.jsx"));

const NAV_ITEMS = [
  { key: "simulator", label: "Commercial Impact Simulator", icon: SlidersHorizontal },
  { key: "segments", label: "Segment Response", icon: Users },
  { key: "inference", label: "Statistical Summary", icon: BarChart3 },
];

export default function App() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window === "undefined") return false;
    const saved = window.localStorage.getItem("after_the_send_theme");
    if (saved === "dark") return true;
    if (saved === "light") return false;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  const [activeTab, setActiveTab] = useState("simulator");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [isCompact, setIsCompact] = useState(
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", isDark);
    root.style.colorScheme = isDark ? "dark" : "light";
    window.localStorage.setItem("after_the_send_theme", isDark ? "dark" : "light");
  }, [isDark]);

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
  const controlArm = useMemo(
    () => data?.overview.find((r) => r.treatment_arm === "No E-Mail"),
    [data]
  );

  const headerMetadata = data
    ? `N = ${data.validity.row_count.toLocaleString()} | SRM p = ${data.validity.srm_p_value.toFixed(4)}`
    : "64,000 Randomized Customers";

  return (
    <div className="min-h-screen flex flex-col bg-[var(--app-bg)] text-[var(--app-ink-primary)] transition-colors">
      {/* Two-Tier Dark Civic Watch Header */}
      <header className="sticky top-0 z-20 bg-[var(--app-header-bg)] text-white shadow-sm">
        <div className="max-w-[1400px] mx-auto px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-2 h-2 rounded-full bg-[#34D399] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h1 className="text-base font-semibold tracking-tight text-white truncate">
                After the Send
              </h1>
              <p className="text-xs text-slate-300 truncate">
                Marketing Experimentation &amp; Incrementality Analysis
              </p>
            </div>
          </div>

          <HeaderActions
            metadata={headerMetadata}
            githubUrl="https://github.com/mfathulr/after-the-send"
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />
        </div>

        <div className="border-t border-white/10">
          <nav
            aria-label="Primary navigation"
            className="max-w-[1400px] mx-auto px-6 flex overflow-x-auto gap-1 whitespace-nowrap"
          >
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                    active
                      ? "border-white text-white bg-white/10"
                      : "border-transparent text-slate-300 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1400px] mx-auto px-6 py-6">
        {error ? (
          <div className="mx-auto max-w-xl rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5">
            <h2 className="text-base font-semibold text-[var(--app-alert)]">
              Analysis data is currently unavailable
            </h2>
            <p className="mt-1 text-sm text-[var(--app-ink-secondary)]">
              Please refresh this page or ensure the local analysis service is running.
            </p>
          </div>
        ) : !data || !mensSpend || !womensSpend || !controlArm ? (
          <div className="flex min-h-[320px] items-center justify-center text-sm text-[var(--app-ink-muted)]">
            Loading experiment analysis...
          </div>
        ) : (
          <>
            {/* Persistent Observed Experiment Anchor Strip */}
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3.5">
                <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Mens Campaign Incremental Spend
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  +{fmtUsd(mensSpend.absolute_lift, 2)}{" "}
                  <span className="text-xs font-medium" style={{ color: "var(--app-good)" }}>
                    (+{(mensSpend.relative_lift * 100).toFixed(0)}% vs control, Holm p{" "}
                    {fmtP(mensSpend.p_value_holm_primary)})
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3.5">
                <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Womens Campaign Incremental Spend
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  +{fmtUsd(womensSpend.absolute_lift, 2)}{" "}
                  <span className="text-xs font-medium" style={{ color: "var(--app-good)" }}>
                    (+{(womensSpend.relative_lift * 100).toFixed(0)}% vs control, Holm p{" "}
                    {fmtP(womensSpend.p_value_holm_primary)})
                  </span>
                </p>
              </div>

              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-3.5">
                <p className="text-xs font-medium text-[var(--app-ink-muted)]">
                  Control Group Baseline (14-Day Window)
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--app-ink-primary)]">
                  {fmtUsd(controlArm.average_spend, 2)}{" "}
                  <span className="text-xs font-normal text-[var(--app-ink-muted)]">
                    (Visit {fmtPct(controlArm.visit_rate)} | Conversion{" "}
                    {fmtPct(controlArm.conversion_rate, 2)})
                  </span>
                </p>
              </div>
            </div>

            <Suspense
              fallback={
                <div className="py-12 text-center text-sm text-[var(--app-ink-muted)]">
                  Loading view...
                </div>
              }
            >
              {activeTab === "simulator" && (
                <SimulatorView
                  data={data}
                  mensSpend={mensSpend}
                  womensSpend={womensSpend}
                  isDark={isDark}
                  isCompact={isCompact}
                />
              )}
              {activeTab === "segments" && (
                <SegmentsView data={data} isDark={isDark} isCompact={isCompact} />
              )}
              {activeTab === "inference" && (
                <InferenceView data={data} isDark={isDark} isCompact={isCompact} />
              )}
            </Suspense>
          </>
        )}
      </main>

      <footer className="border-t border-[var(--app-border)] bg-[var(--app-surface)]">
        <div className="max-w-[1400px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--app-ink-muted)]">
          <span>After the Send | Marketing Experimentation &amp; Incrementality Study</span>
          <span className="tabular-nums">64,000 Randomized Retail Customers | 14-Day Window</span>
        </div>
      </footer>
    </div>
  );
}
