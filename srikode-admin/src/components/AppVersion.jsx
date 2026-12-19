// Admin version, set at build time from the git history (see appVersion.mjs)
const app = import.meta.env.VITE_APP_VERSION || {};

export default function AppVersion({ compact = false }) {
  if (!app.version) return null;
  const updated = app.date
    ? new Date(app.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  return (
    <a
      href={app.url}
      target="_blank"
      rel="noopener noreferrer"
      title={`Version ${app.version}${app.sha ? ` (${app.sha})` : ""}${updated ? `, updated ${updated}` : ""}`}
      className="flex items-center justify-center gap-1.5 text-[10px] font-semibold text-slate-500 hover:text-slate-300 transition"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      v{app.version}
      {!compact && updated && <span className="font-normal">· {updated}</span>}
    </a>
  );
}
