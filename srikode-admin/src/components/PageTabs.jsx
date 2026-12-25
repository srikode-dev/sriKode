/** Tab bar for pages that hold several views (use with useTab from utils/useTab.js). tabs: [{ id, label, icon, hint?, badge? }] */
export default function PageTabs({ tabs, current, onSelect, label }) {
  const withHints = tabs.some((t) => t.hint);
  return (
    <div
      role="tablist"
      aria-label={label}
      className={`grid gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm ${
        tabs.length === 2 ? "sm:grid-cols-2" : tabs.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4"
      }`}
    >
      {tabs.map((t) => {
        const active = t.id === current.id;
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(t.id)}
            className={`flex items-center gap-3 rounded-xl px-4 text-left transition cursor-pointer ${withHints ? "py-3" : "justify-center py-2.5"} ${
              active
                ? "bg-linear-to-r from-blue-600 to-indigo-500 text-white shadow-[0_0_18px_-4px_rgba(59,130,246,0.7)]"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            {Icon && (
              <span className={withHints ? `rounded-lg p-2 ${active ? "bg-white/15" : "bg-slate-100 text-slate-500"}` : ""}>
                <Icon className="h-4 w-4" />
              </span>
            )}
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold">{t.label}</span>
              {t.hint && <span className={`block truncate text-xs ${active ? "text-blue-100" : "text-slate-400"}`}>{t.hint}</span>}
            </span>
            {t.badge > 0 && (
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                  active ? "bg-white text-blue-700" : "bg-rose-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.6)]"
                }`}
              >
                {t.badge > 99 ? "99+" : t.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
