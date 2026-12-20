import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, Info, ExternalLink, Search, Copy, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { GRADE } from "../utils/contentGrade.js";

const GROUPS = [
  { key: "originality", label: "Originality", hint: "Compared with every other post on your site." },
  { key: "quality", label: "Writing quality", hint: "Length, readability, structure and filler." },
  { key: "value", label: "Value for readers", hint: "What makes a post worth reading and trusting." },
  { key: "seo", label: "Search basics", hint: "Titles, descriptions and image text." }
];

const STATUS = {
  fail: { icon: XCircle, tone: "text-rose-600", bg: "bg-rose-50 border-rose-200" },
  warn: { icon: AlertTriangle, tone: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  info: { icon: Info, tone: "text-sky-600", bg: "bg-sky-50 border-sky-200" },
  pass: { icon: CheckCircle2, tone: "text-emerald-600", bg: "bg-white border-slate-200" }
};
const ORDER = { fail: 0, warn: 1, info: 2, pass: 3 };


// Questions only the author can answer. Ticks are kept in this browser.
const CHECKLIST = [
  "The first screen answers what the reader came for",
  "It includes something I tried, measured or decided myself",
  "Code and steps were tested on current versions",
  "It says what can go wrong and how to fix it",
  "Images are my own (screenshots of my results, diagrams) or properly credited",
  "Facts and numbers link to their source",
  "I would be happy to put my name on it"
];

function ScoreRing({ score, grade }) {
  const r = 30, c = 2 * Math.PI * r;
  return (
    <div className="relative h-20 w-20 shrink-0">
      <svg viewBox="0 0 72 72" className="h-20 w-20 -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#e2e8f0" strokeWidth="7" />
        <circle cx="36" cy="36" r={r} fill="none" stroke={GRADE[grade].ring} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-xl font-black text-slate-900">{score}</div>
    </div>
  );
}

function Checklist({ storageKey }) {
  const key = `content-checklist:${storageKey || "new"}`;
  const [ticked, setTicked] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
  });
  const toggle = (i) => {
    const next = ticked.includes(i) ? ticked.filter((x) => x !== i) : [...ticked, i];
    setTicked(next);
    localStorage.setItem(key, JSON.stringify(next));
  };
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4">
      <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <ListChecks className="h-4 w-4 text-indigo-600" /> Your own review
        <span className="ml-auto text-xs font-semibold text-slate-400">{ticked.length}/{CHECKLIST.length}</span>
      </h4>
      <p className="mt-1 text-xs text-slate-500">Things no tool can judge. Ticks are saved in this browser only.</p>
      <ul className="mt-3 space-y-2">
        {CHECKLIST.map((q, i) => (
          <li key={q}>
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700">
              <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} className="mt-0.5 h-4 w-4 accent-indigo-600" />
              <span className={ticked.includes(i) ? "text-slate-400 line-through" : ""}>{q}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ContentCheckReport({ report, comparedWith, postId, onOpenPost }) {
  const [showPassed, setShowPassed] = useState(false);
  if (!report) return null;
  const g = GRADE[report.grade];

  return (
    <div className="space-y-4">
      {/* Summary */}
      <section className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4">
        <ScoreRing score={report.score} grade={report.grade} />
        <div className="min-w-0 space-y-1.5">
          <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${g.tone}`}>{g.label}</span>
          <p className="text-sm text-slate-600">
            {report.counts.fail ? `${report.counts.fail} to fix · ` : ""}
            {report.counts.warn} to improve
          </p>
          <p className="text-xs text-slate-400">
            {report.stats.words.toLocaleString("en-IN")} words · {report.stats.headings} headings · {report.stats.codeBlocks} code · {report.stats.images} images
            {report.originality !== null && <> · <b className="text-slate-600">{report.originality}% original</b> vs {comparedWith ?? "your"} posts</>}
          </p>
        </div>
      </section>

      {/* Checks by group */}
      {GROUPS.map(({ key, label, hint }) => {
        const all = report.checks.filter((c) => c.group === key).sort((a, b) => ORDER[a.status] - ORDER[b.status]);
        const shown = showPassed ? all : all.filter((c) => c.status !== "pass");
        if (!all.length) return null;
        const passed = all.length - all.filter((c) => c.status !== "pass").length;
        return (
          <section key={key} className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</h4>
              <span className="text-[11px] text-slate-400">{passed}/{all.length} passed</span>
            </div>
            {!shown.length && <p className="text-xs text-slate-400">{hint} All good.</p>}
            {shown.map((c) => {
              const S = STATUS[c.status];
              return (
                <div key={c.id} className={`rounded-xl border p-3 ${S.bg}`}>
                  <div className="flex items-start gap-2">
                    <S.icon className={`mt-0.5 h-4 w-4 shrink-0 ${S.tone}`} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{c.label}</p>
                      {c.detail && <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{c.detail}</p>}
                      {c.phrases?.length > 0 && (
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {c.phrases.map((p) => (
                            <span key={p} className="rounded-md bg-white/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200">“{p}”</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </section>
        );
      })}
      <button type="button" onClick={() => setShowPassed((v) => !v)} className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer">
        {showPassed ? "Hide passed checks" : "Show passed checks too"}
      </button>

      {/* Closest own posts */}
      {report.matches?.some((m) => m.overlap > 0 || m.titleSimilarity >= 50) && (
        <section className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">Closest of your posts</h4>
          {report.matches.filter((m) => m.overlap > 0 || m.titleSimilarity >= 50).map((m) => (
            <div key={m.id} className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => onOpenPost?.(m.id)} className="min-w-0 truncate text-left text-sm font-semibold text-slate-800 hover:text-indigo-600 cursor-pointer">
                  {m.title}
                </button>
                <span className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${m.overlap >= 30 ? "bg-rose-100 text-rose-700" : m.overlap >= 12 ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"}`}>
                  {m.overlap}% text
                </span>
              </div>
              {m.passages?.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {m.passages.map((p) => <li key={p} className="border-l-2 border-amber-300 pl-2 text-xs italic text-slate-600">{p}</li>)}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {/* Web check */}
      {report.webPhrases?.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Search className="h-4 w-4 text-indigo-600" /> Check the web</h4>
          <p className="mt-1 text-xs text-slate-500">
            Searches a few distinctive sentences in quotes. If another site shows the same wording, rewrite that part.
            The search opens in your browser; the text isn’t sent anywhere else.
          </p>
          <ul className="mt-3 space-y-2">
            {report.webPhrases.map((w) => (
              <li key={w.url} className="flex items-start gap-2">
                <a href={w.url} target="_blank" rel="noreferrer" className="group flex min-w-0 flex-1 items-start gap-1.5 text-xs text-slate-700 hover:text-indigo-700">
                  <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-indigo-600" />
                  <span>“{w.phrase}”</span>
                </a>
                <button type="button" title="Copy" onClick={() => navigator.clipboard.writeText(`"${w.phrase}"`).then(() => toast.success("Copied"))}
                  className="shrink-0 rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer">
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Checklist key={postId || "new"} storageKey={postId} />
    </div>
  );
}
