import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileSearch, RefreshCw, Loader2, Copy as CopyIcon, Info } from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import { GRADE } from "../utils/contentGrade.js";

const FILTERS = [
  { key: "all", label: "All posts" },
  { key: "live", label: "Live" },
  { key: "upcoming", label: "Drafts & scheduled" },
  { key: "attention", label: "Needs attention" }
];
const STATUS_PILL = {
  live: "bg-emerald-50 text-emerald-700",
  scheduled: "bg-indigo-50 text-indigo-700",
  draft: "bg-slate-100 text-slate-600"
};

const loadOverview = () => axiosInstance.get("/blogs/admin/content-check/overview").then((r) => r.data.posts || []);

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export default function ContentCheck() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let alive = true;
    loadOverview()
      .then((rows) => alive && setPosts(rows))
      .catch((err) => alive && toast.error(err.response?.data?.message || "Could not load the content check."))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    loadOverview()
      .then(setPosts)
      .catch((err) => toast.error(err.response?.data?.message || "Could not load the content check."))
      .finally(() => setLoading(false));
  }, []);

  const rows = useMemo(() => {
    const list = posts || [];
    if (filter === "live") return list.filter((p) => p.status === "live");
    if (filter === "upcoming") return list.filter((p) => p.status !== "live");
    if (filter === "attention") return list.filter((p) => p.grade !== "ready" || p.fails > 0 || (p.topMatch?.overlap || 0) >= 12);
    return list;
  }, [posts, filter]);

  const summary = useMemo(() => {
    const list = posts || [];
    const avg = list.length ? Math.round(list.reduce((a, p) => a + p.score, 0) / list.length) : 0;
    return {
      avg,
      ready: list.filter((p) => p.grade === "ready").length,
      overlaps: list.filter((p) => (p.topMatch?.overlap || 0) >= 12).length,
      thin: list.filter((p) => p.words < 700).length,
      total: list.length
    };
  }, [posts]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      <div className="flex flex-wrap items-center gap-3">
        <div className="rounded-xl bg-indigo-50 p-2.5"><FileSearch className="h-5 w-5 text-indigo-600" /></div>
        <div>
          <h1 className="text-xl font-bold text-slate-900">Content Check</h1>
          <p className="text-sm text-slate-500">Originality against your own posts, writing quality and search basics, for every post.</p>
        </div>
        <button type="button" onClick={refresh} disabled={loading}
          className="ml-auto flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />} Re-check all
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Average score" value={posts ? summary.avg : "–"} hint={`${summary.total} posts`} />
        <Stat label="Ready" value={posts ? summary.ready : "–"} hint="Score 85 or more" />
        <Stat label="Overlapping posts" value={posts ? summary.overlaps : "–"} hint="12%+ text shared with another post" />
        <Stat label="Short posts" value={posts ? summary.thin : "–"} hint="Under 700 words of explanation" />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-sky-800">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Scores come from checks your site can run on its own: no text leaves the server. To check the wider web, open a post and use the
          “Check the web” searches in its report. A score is a guide, not a verdict: what matters most is whether a post genuinely helps the reader.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${filter === f.key ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"}`}>
            {f.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && !posts ? (
          <div className="flex h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-indigo-600" /></div>
        ) : !rows.length ? (
          <p className="p-8 text-center text-sm text-slate-500">Nothing here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Post</th>
                  <th className="px-4 py-3">Words</th>
                  <th className="px-4 py-3">Closest own post</th>
                  <th className="px-4 py-3">To improve</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((p) => {
                  const g = GRADE[p.grade];
                  return (
                    <tr key={p.id} onClick={() => navigate(`/blogs/edit/${p.id}?check=1`)} className="cursor-pointer align-top hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <span className={`inline-flex min-w-12 justify-center rounded-full border px-2 py-0.5 text-xs font-black ${g.tone}`}>{p.score}</span>
                      </td>
                      <td className="max-w-sm px-4 py-3">
                        <p className="font-semibold text-slate-800 line-clamp-2">{p.title}</p>
                        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_PILL[p.status]}`}>{p.status}</span>
                      </td>
                      <td className={`px-4 py-3 tabular-nums ${p.words < 300 ? "font-bold text-rose-600" : p.words < 700 ? "text-amber-600" : "text-slate-600"}`}>
                        {p.words.toLocaleString("en-IN")}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        {p.topMatch ? (
                          <div className="flex items-start gap-1.5">
                            <CopyIcon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${p.topMatch.overlap >= 30 ? "text-rose-500" : p.topMatch.overlap >= 12 ? "text-amber-500" : "text-slate-300"}`} />
                            <span className="text-xs text-slate-600">
                              <b className={p.topMatch.overlap >= 12 ? "text-slate-900" : ""}>{p.topMatch.overlap}%</b> · <span className="line-clamp-1">{p.topMatch.title}</span>
                            </span>
                          </div>
                        ) : <span className="text-xs text-emerald-600">No overlap</span>}
                      </td>
                      <td className="max-w-md px-4 py-3">
                        {p.issues.length ? (
                          <ul className="space-y-0.5 text-xs text-slate-600">
                            {p.issues.slice(0, 3).map((i) => <li key={i} className="line-clamp-1">• {i}</li>)}
                            {p.issues.length > 3 && <li className="text-slate-400">+{p.issues.length - 3} more</li>}
                          </ul>
                        ) : <span className="text-xs text-emerald-600">Nothing flagged</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
