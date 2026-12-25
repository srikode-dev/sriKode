import { useMemo, useState } from "react";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { TrendingUp, Calendar } from "lucide-react";

// Everything the graph can show. People first, then bots, then the old counter.
const SERIES = [
  { key: "visitors", label: "Real visitors", color: "#10b981", group: "people" },
  { key: "views", label: "Page views", color: "#2563eb", group: "people" },
  { key: "engaged", label: "Engaged reads", color: "#8b5cf6", group: "people" },
  { key: "botsSearch", label: "Search engines", color: "#f59e0b", group: "bots" },
  { key: "botsCrawlers", label: "Crawlers", color: "#0ea5e9", group: "bots" },
  { key: "botsScrapers", label: "Bots & scrapers", color: "#e11d48", group: "bots" },
  { key: "old", label: "Old counter", color: "#64748b", group: "old", hint: "View counter from before real readers were counted. It includes bots." }
];

const PRESETS = [
  { id: "people", label: "Readers", keys: ["visitors", "views"] },
  { id: "bots", label: "Bots", keys: ["botsSearch", "botsCrawlers", "botsScrapers"] },
  { id: "compare", label: "Readers vs bots", keys: ["visitors", "botsSearch", "botsCrawlers", "botsScrapers"] },
  { id: "all", label: "Everything", keys: SERIES.map((s) => s.key) }
];

const shortDay = (day) => new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const longDay = (day) => new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[180px] rounded-xl border border-slate-800 bg-slate-950 p-3 text-white shadow-xl">
      <p className="mb-1.5 text-[11px] font-semibold text-slate-400">{longDay(label)}</p>
      {payload.map((p) => (
        <div key={p.dataKey} className="flex items-center justify-between gap-4 py-0.5 text-xs">
          <span className="flex items-center gap-2 text-slate-300">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: p.color }} />
            {p.name}
          </span>
          <span className="font-black tabular-nums">{Number(p.value || 0).toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

function Switch({ options, value, onChange }) {
  return (
    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 text-xs">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`rounded-lg px-3 py-1 font-semibold transition cursor-pointer ${
            value === o.id ? "bg-white font-bold text-blue-600 shadow-2xs" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * One graph for readers, bots and the old counter.
 * series: [{ day: "YYYY-MM-DD", visitors, views, engaged, botsSearch, botsCrawlers, botsScrapers }]
 * oldDaily: [{ day: "YYYY-MM-DD", views }] from the old counter (optional)
 */
export default function TrafficChart({ series = [], oldDaily = [] }) {
  const [type, setType] = useState("area");
  const [shown, setShown] = useState(["visitors", "views", "botsSearch", "botsCrawlers", "botsScrapers"]);

  const rows = useMemo(() => {
    const old = new Map(oldDaily.map((d) => [d.day, d.views]));
    return series.map((r) => ({ ...r, old: old.get(r.day) || 0 }));
  }, [series, oldDaily]);

  const active = SERIES.filter((s) => shown.includes(s.key));
  const preset = PRESETS.find((p) => p.keys.length === shown.length && p.keys.every((k) => shown.includes(k)))?.id;
  const toggle = (key) => setShown((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  const totals = Object.fromEntries(SERIES.map((s) => [s.key, rows.reduce((n, r) => n + (r[s.key] || 0), 0)]));
  const empty = active.length === 0 || rows.every((r) => active.every((s) => !r[s.key]));

  const axis = { axisLine: false, tickLine: false, tick: { fontSize: 11, fill: "#64748b", fontWeight: 500 } };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-4 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-800">
            <TrendingUp className="h-4 w-4 text-blue-600" /> Visits over time
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">Pick what to show below. Bots are split into search engines, crawlers and scrapers.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Switch options={PRESETS} value={preset} onChange={(id) => setShown(PRESETS.find((p) => p.id === id).keys)} />
          <Switch options={[{ id: "area", label: "Wave" }, { id: "bar", label: "Bars" }]} value={type} onChange={setType} />
        </div>
      </div>

      {/* Series filter: click to show or hide each line */}
      <div className="mb-5 flex flex-wrap gap-2">
        {SERIES.map((s) => {
          const on = shown.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggle(s.key)}
              title={s.hint}
              aria-pressed={on}
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                on ? "border-slate-300 bg-white text-slate-800 shadow-sm" : "border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-600"
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full transition" style={{ backgroundColor: on ? s.color : "#cbd5e1", boxShadow: on ? `0 0 8px ${s.color}` : "none" }} />
              {s.label}
              <span className={`tabular-nums ${on ? "text-slate-500" : "text-slate-300"}`}>{totals[s.key].toLocaleString()}</span>
            </button>
          );
        })}
      </div>

      {empty ? (
        <div className="flex h-72 flex-col items-center justify-center gap-2 text-slate-400">
          <Calendar className="h-8 w-8 text-slate-300" />
          <p className="text-sm font-semibold">{active.length ? "Nothing recorded for these days yet." : "Pick at least one item above."}</p>
        </div>
      ) : (
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {type === "area" ? (
              <AreaChart data={rows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  {active.map((s) => (
                    <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={s.color} stopOpacity={s.group === "people" ? 0.35 : 0.2} />
                      <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                    </linearGradient>
                  ))}
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} dy={10} {...axis} />
                <YAxis allowDecimals={false} dx={-10} {...axis} />
                <Tooltip content={<ChartTooltip />} />
                {active.map((s) => (
                  <Area
                    key={s.key}
                    type="monotone"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.color}
                    strokeWidth={s.group === "people" ? 3 : 2}
                    strokeDasharray={s.group === "old" ? "5 4" : undefined}
                    fill={`url(#fill-${s.key})`}
                    fillOpacity={1}
                    animationDuration={600}
                  />
                ))}
              </AreaChart>
            ) : (
              <BarChart data={rows} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="day" tickFormatter={shortDay} minTickGap={24} dy={10} {...axis} />
                <YAxis allowDecimals={false} dx={-10} {...axis} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "#f1f5f9" }} />
                {active.map((s) => (
                  // People side by side; bots stacked into one bar so the chart stays readable
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color}
                    stackId={s.group === "bots" ? "bots" : undefined}
                    radius={s.group === "bots" ? [0, 0, 0, 0] : [5, 5, 0, 0]}
                    maxBarSize={28}
                    animationDuration={600}
                  />
                ))}
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
