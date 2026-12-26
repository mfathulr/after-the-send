export default function PageHeader({ title, subtitle, rightControl }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-[var(--app-ink-primary)]">
          {title}
        </h2>
        {subtitle && (
          <p className="mt-0.5 text-xs text-[var(--app-ink-muted)] tabular-nums">
            {subtitle}
          </p>
        )}
      </div>
      {rightControl && <div className="shrink-0">{rightControl}</div>}
    </div>
  );
}
