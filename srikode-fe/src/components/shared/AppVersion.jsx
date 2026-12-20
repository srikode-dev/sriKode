// Version of the site, set at build time from the git history (see appVersion.mjs)
const version = process.env.NEXT_PUBLIC_APP_VERSION;
const date = process.env.NEXT_PUBLIC_APP_DATE;

export default function AppVersion({ className = "" }) {
  if (!version) return null;
  const updated = date
    ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  return (
    <span className={`inline-flex items-center gap-1.5 font-medium text-sk-text-faint ${className}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      v{version}
      {updated && <span>· Updated {updated}</span>}
    </span>
  );
}
