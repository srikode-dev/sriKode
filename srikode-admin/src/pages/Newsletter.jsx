import { useCallback, useEffect, useState } from "react";
import {
  Send, Trash2, Loader, Mail, Megaphone, Inbox, RefreshCw, RotateCcw, XCircle, Bell, BellOff,
  Users, Settings2, FlaskConical, AlertTriangle, CheckCircle2, Clock
} from "lucide-react";
import { toast } from "sonner";
import useNewsletterStore from "../store/newsletterStore.js";
import { emailApi, POST_MODES } from "../utils/emailApi.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import { SkeletonCards, SkeletonRows } from "../components/ui/Skeleton.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { confirmAction } from "../utils/confirm.js";

const fmtDateTime = (d) =>
  new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

const KIND = {
  post: { label: "New post", cls: "bg-blue-50 text-blue-700 border-blue-100" },
  digest: { label: "Daily digest", cls: "bg-violet-50 text-violet-700 border-violet-100" },
  roundup: { label: "Weekly/monthly digest", cls: "bg-indigo-50 text-indigo-700 border-indigo-100" },
  announcement: { label: "Announcement", cls: "bg-amber-50 text-amber-700 border-amber-100" }
};
const STATUS = {
  queued: { label: "Waiting", cls: "bg-slate-100 text-slate-600" },
  sending: { label: "Sending", cls: "bg-blue-100 text-blue-700" },
  done: { label: "Sent", cls: "bg-emerald-100 text-emerald-700" },
  failed: { label: "Failed", cls: "bg-red-100 text-red-700" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-400" }
};

function Meter({ label, used, limit }) {
  const pct = Math.min(100, Math.round((used / Math.max(limit, 1)) * 100));
  return (
    <div>
      <div className="flex justify-between text-xs font-semibold text-slate-500">
        <span>{label}</span>
        <span className="tabular-nums text-slate-700">{used.toLocaleString()} / {limit.toLocaleString()}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function Stat({ label, value, hint, tone = "text-slate-800" }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
      <p className={`mt-0.5 text-2xl font-bold tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  );
}

const loadEmailData = () => Promise.all([emailApi.overview(), emailApi.jobs()]);

const emptyDraft = { subject: "", message: "", buttonText: "", buttonUrl: "" };

export default function Newsletter() {
  const { subscribers, loading, error, fetchSubscribers, deleteSubscriber } = useNewsletterStore();
  const [overview, setOverview] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState("");
  const [limits, setLimits] = useState(null);
  const [showLimits, setShowLimits] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);

  const apply = useCallback(([ov, list]) => {
    setOverview(ov);
    setJobs(list);
    setLimits((cur) => cur || { dailyLimit: ov.settings.dailyLimit, monthlyLimit: ov.settings.monthlyLimit, reserve: ov.settings.reserve });
  }, []);

  const refresh = useCallback(
    () => loadEmailData().then(apply).catch((err) => toast.error(err.message)),
    [apply]
  );

  useEffect(() => {
    let alive = true;
    fetchSubscribers();
    loadEmailData()
      .then((data) => alive && apply(data))
      .catch((err) => toast.error(err.message));
    return () => {
      alive = false;
    };
  }, [fetchSubscribers, apply]);

  const run = async (key, fn, success) => {
    setBusy(key);
    try {
      const out = await fn();
      if (success) toast.success(typeof success === "function" ? success(out) : success);
      await Promise.all([refresh(), fetchSubscribers()]);
      return out;
    } catch (err) {
      toast.error(err.message);
      return null;
    } finally {
      setBusy("");
    }
  };

  const setMode = (postMode) =>
    run("mode", () => emailApi.saveSettings({ postMode }), `New-post emails: ${POST_MODES.find((m) => m.id === postMode)?.label}`);

  const saveLimits = () =>
    run("limits", () => emailApi.saveSettings(limits), "Limits saved");

  const sendTest = () =>
    run("test", () => emailApi.announce({ ...draft, test: true }), (out) => out.message);

  const sendAll = async () => {
    const n = overview?.subscribers.active || 0;
    if (!(await confirmAction({ title: `Send to all ${n} subscribers?`, message: `"${draft.subject}" also goes to people who turned off new-post emails. It can't be undone once sent.`, confirmLabel: "Send now" }))) return;
    const out = await run("send", () => emailApi.announce(draft), (o) =>
      o.job?.status === "done" ? `Sent to ${o.job.sent} subscribers` : `Queued: ${o.job?.sent || 0} sent now, the rest as the daily limit allows`);
    if (out) setDraft(emptyDraft);
  };

  const toggleSubscriberPosts = (sub) =>
    run(`sub-${sub._id}`, () => emailApi.updateSubscriber(sub._id, { postEmails: sub.postEmails === false }),
      sub.postEmails === false ? "Post emails turned on" : "Post emails turned off (still gets announcements)");

  const handleDelete = async (id) => {
    if (!(await confirmAction({ title: "Remove this subscriber?", message: "They won't get any emails, including announcements.", confirmLabel: "Remove", danger: true }))) return;
    const res = await deleteSubscriber(id);
    if (!res.success) toast.error(res.message);
    else refresh();
  };

  const s = overview?.subscribers;
  const st = overview?.settings;
  const draftOk = draft.subject.trim() && draft.message.trim() && (!draft.buttonText.trim() || /^https?:\/\//i.test(draft.buttonUrl.trim()));
  const willWait = overview && s && s.active > overview.budgetToday;


  return (
    <div className="space-y-5">
      {/* Header + numbers */}
      <PageHeader icon={Send} title="Subscribers & emails" desc="New-post emails, announcements and the outbox. Emails go out through Resend, within your plan's limits.">
        <button onClick={refresh} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer">
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </button>
      </PageHeader>
      <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm space-y-5">
        {!s && <SkeletonCards count={5} className="grid-cols-2 lg:grid-cols-5" />}

        {s && (
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <Stat label="Subscribed" value={s.active} hint="get announcements" />
            <Stat label="Post emails on" value={s.postEmails} hint="get new-post emails" tone="text-emerald-600" />
            <Stat label="Post emails off" value={s.postEmailsOff} hint="announcements only" tone="text-amber-600" />
            <Stat label="Awaiting confirmation" value={s.pending || 0} hint="haven't clicked the email link yet" tone="text-blue-500" />
            <Stat label="Unsubscribed" value={s.unsubscribed} hint="get nothing" tone="text-slate-400" />
          </div>
        )}

        {overview && (
          <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] items-end">
            <Meter label="Emails today (UTC day)" used={overview.usage.today} limit={st.dailyLimit} />
            <Meter label="Emails this month" used={overview.usage.month} limit={st.monthlyLimit} />
            <p className="text-xs font-semibold text-slate-500 md:text-right">
              Outbox can still send <span className="text-slate-800 tabular-nums">{overview.budgetToday}</span> today
              <br />
              <span className="text-slate-400 font-normal">{st.reserve} kept free for welcome & contact emails</span>
            </p>
          </div>
        )}

        {st?.pausedUntil && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4" />
            Resend said today's quota is used up. Sending resumes {fmtDateTime(st.pausedUntil)}.
            <button onClick={() => run("unpause", () => emailApi.saveSettings({ clearPause: true }), "Pause cleared")} className="ml-auto text-xs font-bold underline cursor-pointer">
              Clear pause
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-600">{error}</div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {/* New-post emails */}
        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm space-y-4">
          <h3 className="font-bold text-slate-800 flex items-center gap-2"><Mail className="h-5 w-5 text-blue-600" /> New-post emails</h3>
          <div className="grid gap-2 sm:grid-cols-3">
            {POST_MODES.map((m) => {
              const active = st?.postMode === m.id;
              return (
                <button
                  key={m.id}
                  disabled={!st || busy === "mode"}
                  onClick={() => !active && setMode(m.id)}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer disabled:cursor-wait ${
                    active ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <p className={`text-sm font-bold ${active ? "text-blue-700" : "text-slate-700"}`}>{m.label}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-slate-500">{m.hint}</p>
                </button>
              );
            })}
          </div>
          {s && st && (
            <p className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2">
              {st.postMode === "off"
                ? "Nothing is emailed when posts go live."
                : st.postMode === "digest"
                  ? <>Each digest uses <b>{s.postEmails}</b> emails, once a day. Next one: <b>{fmtDateTime(overview.nextDigestAt)}</b>.</>
                  : <>Each post uses <b>{s.postEmails}</b> emails. At 2 posts a day that's <b>{s.postEmails * 2}</b> of your {st.dailyLimit - st.reserve} a day.</>}
              {" "}Readers can turn post emails off from any email and still get announcements.
            </p>
          )}

          <button onClick={() => setShowLimits((v) => !v)} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer">
            <Settings2 className="h-3.5 w-3.5" /> {showLimits ? "Hide" : "Resend plan limits"}
          </button>
          {showLimits && limits && (
            <div className="grid gap-3 sm:grid-cols-4 items-end rounded-xl border border-slate-200 p-3">
              {[
                ["dailyLimit", "Per day"],
                ["monthlyLimit", "Per month"],
                ["reserve", "Keep free daily"]
              ].map(([key, label]) => (
                <label key={key} className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {label}
                  <input
                    type="number"
                    min={key === "reserve" ? 0 : 1}
                    value={limits[key]}
                    onChange={(e) => setLimits((l) => ({ ...l, [key]: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-semibold text-slate-700 normal-case tracking-normal"
                  />
                </label>
              ))}
              <button
                onClick={saveLimits}
                disabled={busy === "limits"}
                className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-60 cursor-pointer"
              >
                Save limits
              </button>
              <p className="sm:col-span-4 text-[11px] text-slate-400">Resend free plan: 100 a day, 3,000 a month. Change these if you upgrade.</p>
            </div>
          )}
        </div>

        {/* Announcement */}
        <div className="bg-white border border-slate-200 p-4 sm:p-5 rounded-2xl shadow-sm space-y-3">
          <h3 className="font-bold text-slate-800 flex items-center gap-2"><Megaphone className="h-5 w-5 text-amber-500" /> Send an announcement</h3>
          <p className="text-xs text-slate-500">
            For events, launches and important news. Goes to <b>everyone subscribed ({s?.active ?? "…"})</b>, including people who turned off
            new-post emails. Unsubscribed people never get it.
          </p>
          <input
            value={draft.subject}
            onChange={(e) => setDraft((d) => ({ ...d, subject: e.target.value }))}
            maxLength={150}
            placeholder="Subject, e.g. Live React workshop this Saturday"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
          />
          <textarea
            value={draft.message}
            onChange={(e) => setDraft((d) => ({ ...d, message: e.target.value }))}
            rows={6}
            placeholder={"Hi there,\n\nWrite your message. Leave a blank line between paragraphs."}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
          />
          <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
            <input
              value={draft.buttonText}
              onChange={(e) => setDraft((d) => ({ ...d, buttonText: e.target.value }))}
              maxLength={60}
              placeholder="Button text (optional)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
            <input
              value={draft.buttonUrl}
              onChange={(e) => setDraft((d) => ({ ...d, buttonUrl: e.target.value }))}
              placeholder="https://… button link"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          {willWait && draftOk && (
            <p className="text-[11px] text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
              About {overview.budgetToday} can go out today; the rest follow over the next days as the limit allows.
            </p>
          )}
          <div className="flex flex-wrap gap-2 justify-end">
            <button
              onClick={sendTest}
              disabled={!draftOk || !!busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {busy === "test" ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <FlaskConical className="h-3.5 w-3.5" />} Send test to me
            </button>
            <button
              onClick={sendAll}
              disabled={!draftOk || !!busy || !s?.active}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50 cursor-pointer"
            >
              {busy === "send" ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send to {s?.active ?? 0} subscribers
            </button>
          </div>
        </div>
      </div>

      {/* Outbox */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-bold text-slate-800 flex items-center gap-2"><Inbox className="h-5 w-5 text-slate-500" /> Outbox</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {overview?.queue.waitingEmails
                ? `${overview.queue.waitingEmails} email(s) waiting. They go out automatically within the daily limit.`
                : "Nothing waiting."}
            </p>
          </div>
          <button
            onClick={() => run("process", () => emailApi.process(), (o) => (o.run?.sent ? `Sent ${o.run.sent} email(s)` : o.run?.skipped || "Nothing to send right now"))}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-60 cursor-pointer"
          >
            {busy === "process" ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Send waiting emails now
          </button>
        </div>
        {jobs.length === 0 ? (
          <p className="px-6 py-8 text-center text-sm text-slate-400">No emails sent through the outbox yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Mailing</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">When</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {jobs.map((job) => {
                  const kind = KIND[job.kind];
                  const status = STATUS[job.status];
                  const title = job.subject || job.blogs?.map((b) => b.title).join(" · ") || "(post removed)";
                  const waitingDigest = job.status === "queued" && new Date(job.sendAfter) > new Date();
                  return (
                    <tr key={job._id} className="border-t border-slate-100 align-top">
                      <td className="px-6 py-3 max-w-md">
                        <span className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${kind.cls}`}>{kind.label}</span>
                        <p className="mt-1 font-semibold text-slate-700 line-clamp-2">{title}</p>
                        {job.kind === "digest" && <p className="text-[11px] text-slate-400">{job.blogs?.length || 0} post(s)</p>}
                        {job.lastError && <p className="mt-1 text-[11px] text-red-600">{job.lastError}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${status.cls}`}>
                          {job.status === "done" ? <CheckCircle2 className="h-3 w-3" /> : waitingDigest ? <Clock className="h-3 w-3" /> : null}
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {job.total ? (
                          <>
                            {job.sent} / {job.total} sent
                            {job.skipped > 0 && <span className="block text-[11px] text-slate-400">{job.skipped} skipped (opted out)</span>}
                          </>
                        ) : (
                          <span className="text-slate-400">not started</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                        {waitingDigest ? <>Goes out {fmtDateTime(job.sendAfter)}</> : fmtDateTime(job.finishedAt || job.startedAt || job.createdAt)}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap">
                        {["queued", "sending"].includes(job.status) && (
                          <button
                            onClick={async () => (await confirmAction({ title: "Cancel this mailing?", message: "Emails already sent stay sent.", confirmLabel: "Cancel mailing", cancelLabel: "Keep it", danger: true })) && run(`job-${job._id}`, () => emailApi.cancel(job._id), "Cancelled")}
                            disabled={!!busy}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Cancel
                          </button>
                        )}
                        {["failed", "cancelled"].includes(job.status) && (
                          <button
                            onClick={() => run(`job-${job._id}`, () => emailApi.retry(job._id), "Queued again")}
                            disabled={!!busy}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Retry
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Subscribers */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="px-6 py-4 border-b border-slate-100">
          <h3 className="font-bold text-slate-800 flex items-center gap-2"><Users className="h-5 w-5 text-slate-500" /> Subscribers</h3>
        </div>
        {loading && subscribers.length === 0 ? (
          <div className="p-2"><SkeletonRows rows={4} /></div>
        ) : subscribers.length === 0 ? (
          <EmptyState icon={Users} title="No subscribers yet" text="People who sign up through the box on your site will appear here." />
        ) : (
          <>
          {/* Phones: one card per subscriber */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {subscribers.map((sub) => {
              const postsOff = sub.postEmails === false;
              const label = sub.pendingConfirm && !sub.isActive ? "Awaiting confirmation" : !sub.isActive ? "Unsubscribed" : postsOff ? "Post emails off" : "Active";
              const tone = sub.pendingConfirm && !sub.isActive ? "bg-blue-50 text-blue-600 border-blue-100" : !sub.isActive ? "bg-slate-100 text-slate-400 border-slate-200" : postsOff ? "bg-amber-50 text-amber-700 border-amber-100" : "bg-emerald-50 text-emerald-600 border-emerald-100";
              return (
                <li key={sub._id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-700">{sub.email}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${tone}`}>{label}</span>
                      <span className="text-[11px] text-slate-400">{new Date(sub.subscribedAt || sub.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  {sub.isActive && (
                    <button onClick={() => toggleSubscriberPosts(sub)} disabled={!!busy} aria-label={postsOff ? "Turn new-post emails back on" : "Turn off new-post emails"} className="rounded-lg border border-slate-200 p-2 text-slate-500 cursor-pointer">
                      {postsOff ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                    </button>
                  )}
                  <button onClick={() => handleDelete(sub._id)} aria-label="Delete subscriber" className="rounded-lg border border-red-100 bg-red-50 p-2 text-red-600 cursor-pointer">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3">Email</th>
                  <th className="px-6 py-3">Status</th>
                  <th className="px-6 py-3">Subscribed</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((sub) => {
                  const postsOff = sub.postEmails === false;
                  return (
                    <tr key={sub._id} className="border-t border-slate-100 hover:bg-slate-50/50 transition">
                      <td className="px-6 py-3 text-sm font-semibold text-slate-700">{sub.email}</td>
                      <td className="px-6 py-3">
                        <span className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          sub.pendingConfirm && !sub.isActive
                            ? "bg-blue-50 text-blue-600 border-blue-100"
                            : !sub.isActive
                            ? "bg-slate-100 text-slate-400 border-slate-200"
                            : postsOff
                              ? "bg-amber-50 text-amber-700 border-amber-100"
                              : "bg-emerald-50 text-emerald-600 border-emerald-100"
                        }`}>
                          {sub.pendingConfirm && !sub.isActive ? "Awaiting confirmation" : !sub.isActive ? "Unsubscribed" : postsOff ? "Post emails off" : "Active"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-sm text-slate-400 font-semibold">
                        {new Date(sub.subscribedAt || sub.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-3 text-right whitespace-nowrap space-x-2">
                        {sub.isActive && (
                          <button
                            onClick={() => toggleSubscriberPosts(sub)}
                            disabled={!!busy}
                            title={postsOff ? "Turn new-post emails back on" : "Turn off new-post emails (keeps announcements)"}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 transition cursor-pointer"
                          >
                            {postsOff ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(sub._id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-red-50 hover:bg-red-600 border border-red-100 text-red-600 hover:text-white transition duration-200 cursor-pointer"
                          title="Delete subscriber"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>
  );
}
