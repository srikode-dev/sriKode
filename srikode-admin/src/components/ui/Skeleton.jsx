/** Shimmering placeholders shown while data loads, shaped like the content that is coming. */
export function Skeleton({ className = "" }) {
  return <div className={`sk-skel ${className}`} aria-hidden="true" />;
}

/** A row of stat cards. */
export function SkeletonCards({ count = 4, className = "sm:grid-cols-2 lg:grid-cols-4" }) {
  return (
    <div className={`grid gap-4 ${className}`} role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-7 w-16" />
            </div>
            <Skeleton className="h-11 w-11 rounded-xl" />
          </div>
          <Skeleton className="mt-5 h-6 w-full" />
        </div>
      ))}
    </div>
  );
}

/** A list or table: rows with an optional square picture on the left. */
export function SkeletonRows({ rows = 5, thumb = false }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm" role="status" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-slate-100 px-4 py-4 last:border-0">
          {thumb && <Skeleton className="h-12 w-16 shrink-0 rounded-lg" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-lg sm:block" />
        </div>
      ))}
    </div>
  );
}

/** One big panel, e.g. a chart or a form. */
export function SkeletonPanel({ height = "h-72" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm" role="status" aria-label="Loading">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="mt-2 h-3 w-64" />
      <Skeleton className={`mt-6 w-full ${height}`} />
    </div>
  );
}

/** A settings page: header card, then a form with labelled fields. */
export function SkeletonForm({ fields = 4, header = true }) {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      {header && <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <Skeleton className="h-11 w-11 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-80 max-w-full" />
        </div>
        <Skeleton className="hidden h-10 w-32 rounded-xl sm:block" />
      </div>}
      <div className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Picture cards in a grid (e.g. videos). */
export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <Skeleton className="aspect-video w-full rounded-none" />
          <div className="space-y-2 p-4">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
