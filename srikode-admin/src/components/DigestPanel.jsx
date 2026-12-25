import { useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarRange, CalendarClock, Send, FlaskConical, Loader, AlertTriangle, FileText, Users } from "lucide-react";
import { toast } from "sonner";
import { emailApi } from "../utils/emailApi.js";
import { confirmAction } from "../utils/confirm.js";

const fmtDate = (d) =>
  new Date(d).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const lastMonthName = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
};

const CHOICES = [
  { id: "week", label: "Weekly digest", hint: "Posts from the last 7 days", icon: CalendarDays, body: { period: "week" } },
  { id: "month", label: "Monthly digest", hint: "Posts from the last 30 days", icon: CalendarRange, body: { period: "month" } },
  { id: "lastMonth", label: "Last month", hint: `Everything from ${lastMonthName()}`, icon: CalendarClock, body: { period: "month", calendarMonth: true } }
];

function AutoCard({ title, when, next, on, busy, onToggle }) {
  return (
    <div className={`flex items-start justify-between gap-4 rounded-2xl border p-5 shadow-sm transition ${on ? "border-blue-200 bg-blue-50/40" : "border-slate-200 bg-white"}`}>
      <div>
        <p className="text-sm font-bold text-slate-800">{title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{when}</p>
        <p className={`mt-2 text-xs font-semibold ${on ? "text-blue-700" : "text-slate-400"}`}>
          {on ? `Next one: ${fmtDate(next)}` : "Off. Turn on to send it by itself."}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={`Send the ${title.toLowerCase()} automatically`}
        disabled={busy}
        onClick={onToggle}
        className={`relative h-6 w-11 shrink-0 rounded-full transition cursor-pointer disabled:opacity-60 ${
          on ? "bg-blue-600 shadow-[0_0_12px_rgba(37,99,235,0.55)]" : "bg-slate-300"
        }`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[22px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

/** Weekly and monthly digests: automatic sending, and sending one now with a live preview. */
export default function DigestPanel() {
  const [overview, setOverview] = useState(null);
  const [choice, setChoice] = useState("week");
  const [noteDraft, setNoteDraft] = useState("");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState({ key: "", data: null, error: "" });
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    emailApi.overview().then((o) => alive && setOverview(o)).catch((err) => toast.error(err.message));
    return () => {
      alive = false;
    };
  }, []);

  // Wait until typing stops before rebuilding the preview
  useEffect(() => {
    const t = setTimeout(() => setNote(noteDraft.trim()), 600);
    return () => clearTimeout(t);
  }, [noteDraft]);

  const body = useMemo(() => ({ ...CHOICES.find((c) => c.id === choice).body, intro: note }), [choice, note]);
  const key = JSON.stringify(body);
  const loading = preview.key !== key;

  useEffect(() => {
    let alive = true;
    const params = { period: body.period, intro: body.intro || undefined, calendarMonth: body.calendarMonth ? "1" : undefined };
    emailApi
      .roundupPreview(params)
      .then((data) => alive && setPreview({ key, data, error: "" }))
      .catch((err) => alive && setPreview({ key, data: null, error: err.message }));
    return () => {
      alive = false;
    };
  }, [body, key]);

  const st = overview?.settings;
  const people = overview?.subscribers?.postEmails ?? 0;
  const count = preview.data?.count ?? 0;
  const waits = overview && people > overview.budgetToday;

  const toggle = async (field) => {
    setBusy(field);
    try {
      const next = await emailApi.saveSettings({ [field]: !st[field] });
      setOverview(next);
      toast.success(next.settings[field] ? "Automatic digest turned on" : "Automatic digest turned off");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  const send = async (test) => {
    if (!test && !(await confirmAction({ title: `Send to ${people} subscriber${people === 1 ? "" : "s"}?`, message: `"${preview.data?.subject}" goes to everyone who gets new-post emails. It can't be undone once sent.`, confirmLabel: "Send digest" }))) return;
    setBusy(test ? "test" : "send");
    try {
      const out = await emailApi.roundupSend({ ...body, test });
      if (test) toast.success(out.message);
      else toast.success(out.job?.status === "done" ? `Sent to ${out.job.sent} subscribers` : "Queued: it goes out as your daily email limit allows");
      if (!test) setNoteDraft("");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
          <CalendarDays className="h-6 w-6 text-blue-600" /> Weekly & monthly digest
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-500">
          One good-looking email that lists every post from a week or a month. It goes to subscribers who get new-post emails,
          and respects your daily sending limit. Turn on automatic sending, or send one yourself below.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <AutoCard title="Weekly digest" when="Every Monday at 10:05 AM, covering the past 7 days" next={overview?.nextRoundups?.week} on={st?.roundupWeekly} busy={!st || busy === "roundupWeekly"} onToggle={() => toggle("roundupWeekly")} />
          <AutoCard title="Monthly digest" when="On the 1st at 10:05 AM, covering the month before" next={overview?.nextRoundups?.month} on={st?.roundupMonthly} busy={!st || busy === "roundupMonthly"} onToggle={() => toggle("roundupMonthly")} />
        </div>
        <p className="mt-3 text-xs text-slate-400">If no posts went live in that period, nothing is sent.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Compose */}
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm xl:col-span-5">
          <div>
            <p className="mb-2 text-sm font-bold text-slate-800">Send one now</p>
            <div className="grid gap-2">
              {CHOICES.map((c) => {
                const active = c.id === choice;
                const Icon = c.icon;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setChoice(c.id)}
                    aria-pressed={active}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition cursor-pointer ${
                      active ? "border-blue-300 bg-blue-50 ring-2 ring-blue-500/20" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <span className={`rounded-lg p-2 ${active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500"}`}><Icon className="h-4 w-4" /></span>
                    <span>
                      <span className="block text-sm font-bold text-slate-800">{c.label}</span>
                      <span className="block text-xs text-slate-500">{c.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-bold text-slate-800">Opening note</span>
            <span className="ml-1 text-xs text-slate-400">optional</span>
            <textarea
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value.slice(0, 600))}
              rows={4}
              placeholder="A line or two from you, e.g. what you worked on this week. Leave empty for the standard greeting."
              className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20"
            />
            <span className="block text-right text-[11px] text-slate-400">{noteDraft.length}/600</span>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><FileText className="h-3.5 w-3.5" /> Posts</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-800">{loading ? "…" : count}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400"><Users className="h-3.5 w-3.5" /> Goes to</p>
              <p className="mt-0.5 text-2xl font-bold tabular-nums text-slate-800">{overview ? people : "…"}</p>
            </div>
          </div>

          {waits && (
            <p className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Your limit allows {overview.budgetToday} more emails today. The rest go out by themselves tomorrow.
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => send(true)}
              disabled={!count || loading || !!busy}
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {busy === "test" ? <Loader className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />} Send test to me
            </button>
            <button
              type="button"
              onClick={() => send(false)}
              disabled={!count || !people || loading || !!busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {busy === "send" ? <Loader className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              Send to {people} subscriber{people === 1 ? "" : "s"}
            </button>
          </div>
        </div>

        {/* Preview */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm xl:col-span-7">
          <div className="border-b border-slate-100 px-5 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Preview · {preview.data?.rangeLabel || "…"}</p>
            <p className="truncate text-sm font-semibold text-slate-800">{preview.data?.subject || (loading ? "Building the preview…" : "Nothing to send")}</p>
          </div>
          <div className="relative h-[760px] bg-slate-100">
            {preview.data?.html ? (
              <iframe title="Digest email preview" srcDoc={preview.data.html} sandbox="" className={`h-full w-full border-0 transition ${loading ? "opacity-50" : ""}`} />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center text-slate-400">
                {loading ? <Loader className="h-7 w-7 animate-spin text-blue-600" /> : <CalendarDays className="h-8 w-8 text-slate-300" />}
                <p className="text-sm font-semibold">{loading ? "Building the preview…" : preview.error || "No posts went live in this period, so there's nothing to send."}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
