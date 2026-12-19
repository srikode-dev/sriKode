// Version of the site, set at build time from the git history (see appVersion.mjs)
const version = process.env.NEXT_PUBLIC_APP_VERSION;
const date = process.env.NEXT_PUBLIC_APP_DATE;
const url = process.env.NEXT_PUBLIC_APP_COMMITS_URL || "https://github.com/srikode-dev/sriKode/commits";

export default function AppVersion({ className = "" }) {
  if (!version) return null;
  const updated = date
    ? new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })
    : "";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title="See what changed recently"
      className={`inline-flex items-center gap-1.5 font-medium text-sk-text-faint hover:text-sk-text-muted transition-colors ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
      v{version}
      {updated && <span>· Updated {updated}</span>}
    </a>
  );
}
