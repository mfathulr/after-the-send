import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export default function SortableTh({
  label,
  sortKey,
  activeSort,
  onSort,
  align = "left",
}) {
  const isActive = activeSort.key === sortKey;
  const ariaSort = isActive
    ? activeSort.dir === "asc"
      ? "ascending"
      : "descending"
    : "none";

  return (
    <th
      aria-sort={ariaSort}
      className={`px-3 py-2.5 font-medium ${align === "right" ? "text-right" : "text-left"}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 text-xs font-medium text-[var(--app-ink-secondary)] hover:text-[var(--app-ink-primary)] transition-colors ${
          align === "right" ? "flex-row-reverse" : ""
        }`}
      >
        <span>{label}</span>
        {isActive ? (
          activeSort.dir === "asc" ? (
            <ArrowUp className="w-3 h-3 text-[var(--app-accent)]" aria-hidden="true" />
          ) : (
            <ArrowDown className="w-3 h-3 text-[var(--app-accent)]" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-40" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}
