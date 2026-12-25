import { useCallback, useEffect, useState } from "react";
import { Users, Eye, Bot, BookOpenCheck, Timer, RefreshCw, Loader2, Info, BarChart2, Globe, LayoutDashboard } from "lucide-react";
import PageHeader from "../components/ui/PageHeader.jsx";
import CountUp from "../components/ui/CountUp.jsx";
import { SkeletonCards, SkeletonPanel } from "../components/ui/Skeleton.jsx";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import { getClientBaseUrl } from "../utils/urlHelper.js";
import LocationsPanel from "../components/LocationsPanel.jsx";
import TrafficChart from "../components/TrafficChart.jsx";
import PageTabs from "../components/PageTabs.jsx";
import { useTab } from "../utils/useTab.js";

const RANGES = [7, 30, 90, 365];

// One page, four views (?tab=overview|readers|locations|bots)
const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "readers", label: "Readers", icon: Users },
  { id: "locations", label: "Locations", icon: Globe },
  { id: "bots", label: "Bots & Crawlers", icon: Bot }
];
const SITE = getClientBaseUrl();

const REF_LABELS = {
  direct: "Direct / bookmarks",
  search: "Search engines",
  social: "Social media",
  ai: "AI assistants",
  email: "Email / newsletter",
  other: "Other websites",
  internal: "Inside the site"
};
const BOT_COLORS = {
  search: "bg-blue-500",
  ai: "bg-violet-500",
  social: "bg-sky-500",
  seo: "bg-amber-500",
  monitor: "bg-slate-400",
  automation: "bg-rose-500",
  script: "bg-red-600",
  other: "bg-slate-300"
};

const fmtSeconds = (s) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const pct = (n, total) => (total ? Math.round((n / total) * 100) : 0);

const loadTraffic = (days) => axiosInstance.get(`/analytics/traffic?days=${days}`).then((r) => r.data);

function Card({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className="sk-lift rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
        <Icon className={`h-4 w-4 ${tone}`} /> {label}
      </div>
      <div className="mt-2 text-3xl font-bold tabular-nums text-slate-800">{value}</div>
      {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}

function LegacyCard({ legacy }) {
  if (!legacy?.total) return null;
  const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const parts = [
    { label: "Likely real readers", value: legacy.likelyReal, cls: "bg-emerald-500", hint: "normal towns and cities" },
    { label: "Website's own server", value: legacy.server, cls: "bg-slate-400", hint: "Ashburn, US: the page's SEO fetch counted every visit twice" },
    { label: "Data centres / bots", value: legacy.dataCentre, cls: "bg-rose-400", hint: "cloud server towns" },
    { label: "No location", value: legacy.unknown, cls: "bg-amber-400", hint: "mostly bots or local testing" }
  ];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-700">Before real-reader tracking: old data, estimated</h3>
        <span className="text-xs text-slate-400">{fmt(legacy.from)} – {fmt(legacy.until)} · {legacy.total.toLocaleString()} views recorded</span>
      </div>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-slate-100">
        {parts.map((p) => (
          <div key={p.label} className={p.cls} style={{ width: `${pct(p.value, legacy.total)}%` }} title={`${p.label}: ${p.value}`} />
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {parts.map((p) => (
          <div key={p.label}>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <span className={`h-2 w-2 rounded-full ${p.cls}`} /> {p.label}
            </p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-800">
              {p.value.toLocaleString()} <span className="text-xs font-semibold text-slate-400">{pct(p.value, legacy.total)}%</span>
            </p>
            <p className="text-[11px] leading-snug text-slate-400">{p.hint}</p>
          </div>
        ))}
      </div>
      {legacy.realCountries.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          Likely real readers by country: {legacy.realCountries.map((c) => `${c.name} ${c.views}`).join(" · ")}.
          <span className="text-slate-400"> Some of the India views are probably your own testing.</span>
        </p>
      )}
      <p className="mt-1 text-[11px] text-slate-400">An estimate from where the old views came from. The old counter didn't record enough to separate bots exactly.</p>
    </div>
  );
}

const CRAWLER_OPTIONS = [
  {
    key: "aiTraining",
    title: "AI training crawlers",
    who: "GPTBot, ClaudeBot, Common Crawl, Google-Extended, Bytespider, Meta…",
    what: "Copy pages to train AI models. They send no readers back."
  },
  {
    key: "aiSearch",
    title: "AI search & assistants",
    who: "ChatGPT search, Perplexity, Claude search, DuckDuckGo Assist…",
    what: "Fetch a page to answer someone's question, usually with a link to you. Can send readers."
  }
];

function CrawlerRules() {
  const [rules, setRules] = useState(null);
  const [saving, setSaving] = useState("");

  useEffect(() => {
    let alive = true;
    axiosInstance
      .get("/cms")
      .then((r) => alive && setRules({ aiTraining: "allow", aiSearch: "allow", ...(r.data?.config?.crawlers || {}) }))
      .catch(() => alive && setRules({ aiTraining: "allow", aiSearch: "allow" }));
    return () => {
      alive = false;
    };
  }, []);

  const save = async (key, value) => {
    setSaving(key);
    try {
      const r = await axiosInstance.put("/cms", { crawlers: { [key]: value } });
      setRules({ aiTraining: "allow", aiSearch: "allow", ...(r.data?.config?.crawlers || {}) });
      toast.success("robots.txt updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't save");
    } finally {
      setSaving("");
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-slate-700">Crawler rules (robots.txt)</h3>
        <a href={`${SITE}/robots.txt`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-600 hover:underline">View robots.txt</a>
      </div>
      <p className="mt-1 text-xs text-slate-500">Search engines and Google's AdSense crawler are always allowed. Well-behaved bots follow these rules; scrapers may ignore them.</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {CRAWLER_OPTIONS.map((o) => {
          const value = rules?.[o.key];
          return (
            <div key={o.key} className="rounded-xl border border-slate-200 p-4">
              <p className="text-sm font-bold text-slate-700">{o.title}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{o.who}</p>
              <p className="mt-1 text-xs text-slate-500">{o.what}</p>
              <div className="mt-3 flex rounded-lg border border-slate-200 p-0.5 w-fit">
                {["allow", "block"].map((v) => (
                  <button
                    key={v}
                    disabled={!rules || !!saving}
                    onClick={() => value !== v && save(o.key, v)}
                    className={`rounded-md px-3 py-1 text-xs font-bold capitalize transition cursor-pointer disabled:cursor-wait ${
                      value === v ? (v === "block" ? "bg-rose-600 text-white" : "bg-emerald-600 text-white") : "text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {saving === o.key && value !== v ? "…" : v}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BarList({ title, rows, total, labelOf = (r) => r.name, valueKey = "views", color = "bg-blue-500", empty = "No data yet" }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h3 className="mb-3 text-sm font-bold text-slate-700">{title}</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-slate-400">{empty}</p>
      ) : (
        <ul className="space-y-2.5">
          {rows.map((r, i) => {
            const v = r[valueKey];
            return (
              <li key={i}>
                <div className="flex justify-between gap-3 text-xs">
                  <span className="truncate font-semibold text-slate-600">{labelOf(r)}</span>
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {v.toLocaleString()} <span className="text-slate-300">· {pct(v, total)}%</span>
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                  <div className={`h-full rounded-full ${typeof color === "function" ? color(r) : color}`} style={{ width: `${Math.max(pct(v, total), 2)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Analytics: real readers, where they come from, locations, and bots, in tabs. */
export default function Analytics() {
  const [currentTab, selectTab] = useTab(TABS);
  const tab = currentTab.id;
  const [mapKey, setMapKey] = useState(0);
  const [days, setDays] = useState(30);
  const [oldDaily, setOldDaily] = useState([]);

  useEffect(() => {
    let alive = true;
    axiosInstance
      .get("/blogs/admin/analytics")
      .then((r) => {
        const rows = (r.data?.dailyViews || []).map((d) => {
          const [dd, mm, yyyy] = String(d._id || d.date || "").split("-");
          return { day: `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`, views: Number(d.views) || 0 };
        });
        if (alive) setOldDaily(rows);
      })
      .catch(() => {}); // the old counter is optional
    return () => {
      alive = false;
    };
  }, []);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setLoading(true);
    return loadTraffic(days)
      .then(setData)
      .catch((err) => toast.error(err.response?.data?.message || "Couldn't load analytics"))
      .finally(() => setLoading(false));
  }, [days]);

  useEffect(() => {
    let alive = true;
    loadTraffic(days)
      .then((d) => alive && setData(d))
      .catch((err) => toast.error(err.response?.data?.message || "Couldn't load analytics"))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [days]);

  const t = data?.totals;
  const humans = t?.views || 0;
  const bots = t?.botHits || 0;
  const landings = (data?.referrers || []).reduce((s, r) => s + r.views, 0);
  const deviceTotal = (data?.devices || []).reduce((s, r) => s + r.views, 0);

  const isMap = tab === "locations";

  return (
    <div className="space-y-5">
      <PageHeader
        icon={BarChart2}
        title="Analytics"
        desc={
          <>
            <span className="block max-w-2xl">
              How many real people read SriKode, what they read and where they come from. A reader is counted after a few seconds on a
              page, once per page per day. Bots are counted separately, so these are the numbers AdSense cares about.
            </span>
            {data?.trackingSince && (
              <span className="mt-1 block text-xs text-slate-400">
                Counting real readers since {new Date(data.trackingSince).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}.
                The map uses all-time view counts, which include bots from before that date.
              </span>
            )}
          </>
        }
      >
          {isMap ? (
            <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-500">All time</span>
          ) : (
            <div className="flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              {RANGES.map((r) => (
                <button
                  key={r}
                  onClick={() => { setLoading(true); setDays(r); }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${days === r ? "bg-linear-to-r from-blue-600 to-indigo-500 text-white shadow-[0_0_12px_-3px_rgba(59,130,246,0.8)]" : "text-slate-500 hover:bg-white"}`}
                >
                  {r === 365 ? "1 year" : `${r} days`}
                </button>
              ))}
            </div>
          )}
          <button
            onClick={isMap ? () => setMapKey((k) => k + 1) : refresh}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 cursor-pointer"
            title="Refresh"
          >
            {loading && !isMap ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          </button>
      </PageHeader>

      <PageTabs tabs={TABS} current={currentTab} onSelect={selectTab} label="Analytics views" />

      {isMap ? (
        <LocationsPanel key={mapKey} />
      ) : !data ? (
        <div className="space-y-6">
          <SkeletonCards count={5} className="sm:grid-cols-2 lg:grid-cols-5" />
          <SkeletonPanel height="h-80" />
        </div>
      ) : tab === "readers" ? (
          <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
            <BarList title="Where readers come from" rows={data.referrers} total={landings} labelOf={(r) => REF_LABELS[r.name] || r.name} color="bg-emerald-500" />
            <BarList title="Referring sites" rows={data.refHosts} total={landings} color="bg-teal-500" />
            <BarList title="Countries" rows={data.countries} total={humans} color="bg-indigo-500" />
            <BarList title="Devices" rows={data.devices} total={deviceTotal} color="bg-blue-500" />
            <BarList title="Browsers" rows={data.browsers} total={humans} color="bg-sky-500" />
            <BarList title="Operating systems" rows={data.os} total={humans} color="bg-slate-500" />
          </div>
      ) : tab === "bots" ? (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <BarList
              title="Bots by type"
              rows={data.bots.byCategory}
              total={bots}
              valueKey="hits"
              labelOf={(r) => r.label}
              color={(r) => BOT_COLORS[r.category] || "bg-slate-400"}
              empty="No bots logged yet."
            />
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-sm font-bold text-slate-700">Which bots</h3>
              {data.bots.byName.length === 0 ? (
                <p className="text-xs text-slate-400">No bots logged yet.</p>
              ) : (
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-xs">
                    <tbody>
                      {data.bots.byName.map((b) => (
                        <tr key={b.name} className="border-t border-slate-100 first:border-0">
                          <td className="py-1.5 pr-2">
                            <span className={`mr-2 inline-block h-2 w-2 rounded-full ${BOT_COLORS[b.category] || "bg-slate-400"}`} />
                            <span className="font-semibold text-slate-600">{b.name}</span>
                          </td>
                          <td className="py-1.5 text-right tabular-nums text-slate-500">{b.hits.toLocaleString()}</td>
                          <td className="py-1.5 pl-3 text-right text-slate-400 whitespace-nowrap">
                            {new Date(b.lastAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="mt-3 flex gap-1.5 text-[11px] text-slate-400">
                <Info className="h-3.5 w-3.5 shrink-0" />{" "}
                Search engine and AdSense crawlers are good. Lots of scripts or headless browsers can mean scraping.
              </p>
            </div>
          </div>

          <CrawlerRules />
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            <Card icon={Users} label="Visitors" value={<CountUp value={t.visitors} />} hint="unique per day, added up" tone="text-emerald-600" />
            <Card icon={Eye} label="Page views" value={<CountUp value={humans} />} hint="by real readers" tone="text-blue-600" />
            <Card icon={BookOpenCheck} label="Engaged" value={`${pct(t.engaged, humans)}%`} hint="read half the page or stayed 30s+" tone="text-violet-600" />
            <Card icon={Timer} label="Avg. time" value={fmtSeconds(t.avgSeconds || 0)} hint="on a page" tone="text-amber-600" />
            <Card icon={Bot} label="Bot requests" value={<CountUp value={bots} />} hint={humans + bots ? `${pct(bots, humans + bots)}% of all page requests` : "none yet"} tone="text-rose-600" />
          </div>

          <TrafficChart series={data.series} oldDaily={oldDaily} />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-sm font-bold text-slate-700">What readers open</h3>
            {data.pages.length === 0 ? (
              <p className="text-xs text-slate-400">No real visits recorded yet. They appear here as readers arrive.</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="pb-2">Page</th>
                    <th className="pb-2 text-right">Views</th>
                    <th className="pb-2 text-right">Engaged</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pages.map((p) => (
                    <tr key={p.path} className="border-t border-slate-100">
                      <td className="py-2 pr-3">
                        <a href={`${SITE}${p.path}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-700 hover:text-blue-600">
                          {p.title || (p.path === "/" ? "Home page" : p.path)}
                        </a>
                        {p.title && <span className="block text-[11px] text-slate-400">{p.path}</span>}
                      </td>
                      <td className="py-2 text-right tabular-nums text-slate-600">{p.views.toLocaleString()}</td>
                      <td className="py-2 text-right tabular-nums text-slate-500">{pct(p.engaged, p.views)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <LegacyCard legacy={data.legacy} />
        </>
      )}
    </div>
  );
}
