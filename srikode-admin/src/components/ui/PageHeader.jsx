/**
 * The same header on every page: icon, title, one line about the page, and its main buttons on the right.
 * Pass the buttons as children.
 */
export default function PageHeader({ icon: Icon, title, desc, children, sticky = false }) {
  return (
    <div
      className={`sk-up relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
        sticky ? "sticky top-0 z-20 bg-white/95 backdrop-blur-md" : ""
      }`}
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-blue-600 via-indigo-500 to-transparent" />
      <div className="flex min-w-0 items-start gap-3.5">
        {Icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-blue-600 to-indigo-500 text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.75)]">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight text-slate-900 sm:text-lg">{title}</h2>
          {desc && <div className="mt-0.5 text-[13px] leading-relaxed text-slate-500 sm:text-sm">{desc}</div>}
        </div>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">{children}</div>}
    </div>
  );
}
