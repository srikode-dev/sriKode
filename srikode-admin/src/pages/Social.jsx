import { useEffect, useMemo, useState } from "react";
import {
  Share2,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  RotateCcw,
  Trash2,
  Plug,
  Unplug,
  ShieldCheck,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Send
} from "lucide-react";
import { toast } from "sonner";
import useBlogStore from "../store/blogStore.js";
import { socialApi, PLATFORM_META } from "../utils/socialApi.js";
import { getClientBaseUrl } from "../utils/urlHelper.js";

// Credentials each platform needs, plus the setup steps shown on its card
const PLATFORM_SETUP = {
  telegram: {
    fields: [
      { key: "botToken", label: "Bot token", secret: true, placeholder: "123456789:AA..." },
      { key: "chatId", label: "Channel", placeholder: "@yourchannel (private channel: -100...)" }
    ],
    steps: [
      <>In Telegram, open <b>@BotFather</b>, send <code>/newbot</code> and copy the bot token it gives you.</>,
      <>Create a channel (a public one with an @username is best) or use one you already have.</>,
      <>Channel → <b>Administrators</b> → <b>Add admin</b> → pick your bot → allow <b>Post messages</b>.</>,
      <>Paste the token and the channel&apos;s @username below. For a private channel use its numeric id (starts with -100).</>
    ]
  },
  bluesky: {
    fields: [
      { key: "identifier", label: "Handle", placeholder: "you.bsky.social" },
      { key: "appPassword", label: "App password", secret: true, placeholder: "xxxx-xxxx-xxxx-xxxx" },
      { key: "service", label: "Server (leave empty for bsky.social)", placeholder: "https://bsky.social", optional: true }
    ],
    steps: [
      <>In Bluesky go to <b>Settings → Privacy and security → App passwords</b> and add one (name it &quot;SriKode&quot;).</>,
      <>Paste your handle and that app password below. Never use your main password.</>
    ]
  },
  facebook: {
    fields: [
      { key: "pageId", label: "Page ID", placeholder: "1234567890" },
      { key: "pageToken", label: "Page access token", secret: true, placeholder: "EAAG..." }
    ],
    steps: [
      <>You need a Facebook <b>Page</b> (Facebook does not allow apps to post to personal profiles).</>,
      <>On <a href="https://developers.facebook.com/apps" target="_blank" rel="noreferrer">developers.facebook.com</a> create an app with the use case <b>&quot;Manage everything on your Page&quot;</b>. It can stay in Development mode because only you use it.</>,
      <>Open <b>Tools → Graph API Explorer</b>, pick your app, add the permissions <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code> and click <b>Generate Access Token</b>. Allow your Page.</>,
      <>Open <b>Access Token Debugger</b>, paste that token and click <b>Extend Access Token</b>.</>,
      <>Back in Graph API Explorer, with the extended token, run <code>me/accounts</code>. Copy your Page&apos;s <code>id</code> and <code>access_token</code>. A Page token made this way does not expire.</>
    ]
  },
  linkedin: {
    fields: [
      { key: "accessToken", label: "Access token (from your Community Management API app)", secret: true, placeholder: "AQV..." },
      { key: "organizationId", label: "Company page ID (only needed if you manage several pages)", placeholder: "12345678 or linkedin.com/company/12345678/admin", optional: true }
    ],
    steps: [
      <>Posts go to your <b>company page</b> only, never your personal profile. LinkedIn must approve this once.</>,
      <>On your company page, set the <b>Website</b> to <code>{getClientBaseUrl()}</code>.</>,
      <>On <a href="https://www.linkedin.com/developers/apps/new" target="_blank" rel="noreferrer">linkedin.com/developers</a> create a <b>new</b> app (not SriKode AutoPost): link your company page, privacy policy <code>{getClientBaseUrl()}/privacy-policy</code>, and your logo.</>,
      <>In the app&apos;s <b>Settings</b> tab click <b>Verify</b> next to your page and approve it as page admin.</>,
      <>In <b>Products</b> request <b>Community Management API</b>, and nothing else on this app. Use case: &quot;Publish our own blog articles to our own company page.&quot; Wait for LinkedIn&apos;s approval email.</>,
      <>After approval: in the <b>Auth</b> tab add the redirect URL <code>https://www.linkedin.com/developers/tools/oauth/redirect</code>, then open the <a href="https://www.linkedin.com/developers/tools/oauth/token-generator" target="_blank" rel="noreferrer">OAuth Token Generator</a>, pick this app, tick <code>w_organization_social</code> and <code>r_organization_admin</code> and copy the token.</>,
      <>Paste it below. The token lasts 60 days; this page warns you before it runs out.</>
    ]
  }
};

const ORDER = ["linkedin", "facebook", "telegram", "bluesky"];

const daysLeft = (date) => (date ? Math.ceil((new Date(date) - Date.now()) / 864e5) : null);
const when = (date) =>
  date ? new Date(date).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

const PlatformDot = ({ platform }) => (
  <span className={`h-2.5 w-2.5 rounded-full ${PLATFORM_META[platform]?.color || "bg-slate-400"}`} />
);

function PlatformCard({ account, onAccounts }) {
  const setup = PLATFORM_SETUP[account.platform];
  const [open, setOpen] = useState(!account.connected);
  const [form, setForm] = useState({});
  // Ticked setup steps, remembered in this browser (LinkedIn approval can take days)
  const doneKey = `social-setup-${account.platform}`;
  const [done, setDone] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(doneKey) || "[]");
    } catch {
      return [];
    }
  });
  const toggleStep = (i) =>
    setDone((prev) => {
      const next = prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i];
      localStorage.setItem(doneKey, JSON.stringify(next));
      return next;
    });
  const [busy, setBusy] = useState(null);
  const left = daysLeft(account.expiresAt);

  const act = async (kind, fn, ok) => {
    setBusy(kind);
    try {
      onAccounts(await fn());
      if (ok) toast.success(ok);
      return true;
    } catch (err) {
      toast.error(err.message);
      return false;
    } finally {
      setBusy(null);
    }
  };

  const connect = async (e) => {
    e.preventDefault();
    const missing = setup.fields.filter((f) => !f.optional && !form[f.key]?.trim());
    if (missing.length) return toast.error(`Fill in: ${missing.map((f) => f.label).join(", ")}`);
    if (await act("connect", () => socialApi.connect(account.platform, form), `${account.label} connected. New posts will be shared there.`)) {
      setForm({});
      setOpen(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <PlatformDot platform={account.platform} />
          <div>
            <h3 className="text-sm font-bold text-slate-800">{account.label}</h3>
            <p className="text-[11px] text-slate-500">
              {account.connected ? <>Connected as <b className="text-slate-700">{account.accountName}</b></> : "Not connected"}
            </p>
          </div>
        </div>
        {account.connected && (
          <label className="flex items-center gap-2 text-[11px] font-bold text-slate-500 cursor-pointer select-none">
            {account.enabled ? "Auto-post on" : "Off"}
            <input
              type="checkbox"
              className="sr-only peer"
              checked={account.enabled}
              disabled={busy === "toggle"}
              onChange={(e) =>
                act("toggle", () => socialApi.toggle(account.platform, e.target.checked), e.target.checked ? `${account.label} switched on.` : `${account.label} switched off.`)
              }
            />
            <span className="relative h-5 w-9 rounded-full bg-slate-200 transition peer-checked:bg-emerald-500 after:absolute after:top-0.5 after:left-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-4" />
          </label>
        )}
      </div>

      {left !== null && left <= 10 && (
        <div className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] ${left <= 0 ? "border-rose-200 bg-rose-50 text-rose-800" : "border-amber-200 bg-amber-50 text-amber-800"}`}>
          <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          {left <= 0 ? "The token has expired. Generate a new one and connect again." : `The token expires in about ${left} day${left === 1 ? "" : "s"}. Generate a new one soon.`}
        </div>
      )}
      {account.lastError && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800">
          <XCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
          <span className="break-words">{account.lastError}</span>
        </div>
      )}

      {account.connected && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => act("test", () => socialApi.test(account.platform), "Connection works.")}
            disabled={!!busy}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {busy === "test" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            Test
          </button>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <Plug className="h-3.5 w-3.5" />
            Replace token
          </button>
          <button
            type="button"
            onClick={() =>
              window.confirm(`Disconnect ${account.label}? The saved token is deleted and nothing more is posted there.`) &&
              act("disconnect", () => socialApi.disconnect(account.platform), `${account.label} disconnected.`)
            }
            disabled={!!busy}
            className="flex items-center gap-1.5 rounded-xl border border-rose-200 px-3 py-1.5 text-[11px] font-bold text-rose-600 hover:bg-rose-50 cursor-pointer disabled:opacity-50"
          >
            <Unplug className="h-3.5 w-3.5" />
            Disconnect
          </button>
        </div>
      )}

      {account.connected && !open ? null : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex w-full items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400 cursor-pointer"
          >
            How to set up
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {open && (
            <>
              <p className="text-[10px] font-semibold text-slate-400">
                {done.length}/{setup.steps.length} steps done · tick each one as you go
              </p>
              <ol className="space-y-1.5 text-[11px] leading-relaxed text-slate-600 [&_a]:font-semibold [&_a]:text-blue-600 [&_a]:underline [&_code]:rounded [&_code]:bg-slate-100 [&_code]:px-1 [&_code]:text-[10px] [&_code]:break-all">
                {setup.steps.map((step, i) => (
                  <li key={i} className={`flex items-start gap-2 rounded-lg px-1.5 py-1 ${done.includes(i) ? "bg-emerald-50/60 text-slate-400" : ""}`}>
                    <input
                      type="checkbox"
                      checked={done.includes(i)}
                      onChange={() => toggleStep(i)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-emerald-600 cursor-pointer"
                      aria-label={`Step ${i + 1} done`}
                    />
                    <span>
                      <b className="mr-1 text-slate-500">{i + 1}.</b>
                      {step}
                    </span>
                  </li>
                ))}
              </ol>
              <form onSubmit={connect} className="space-y-2.5" autoComplete="off">
                {setup.fields.map((f) => (
                  <div key={f.key}>
                    <label className="mb-1 block text-[11px] font-bold text-slate-500">{f.label}</label>
                    <input
                      type={f.secret ? "password" : "text"}
                      value={form[f.key] || ""}
                      onChange={(e) => setForm((prev) => ({ ...prev, [f.key]: e.target.value }))}
                      placeholder={f.placeholder}
                      autoComplete="new-password"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
                    />
                  </div>
                ))}
                <button
                  type="submit"
                  disabled={busy === "connect"}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 cursor-pointer disabled:opacity-60"
                >
                  {busy === "connect" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plug className="h-3.5 w-3.5" />}
                  {account.connected ? "Check & replace" : "Check & connect"}
                </button>
                <p className="text-[10px] text-slate-400">The token is checked with {account.label} first, then stored encrypted. It is never shown again.</p>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const STATUS_STYLE = {
  posted: { cls: "bg-emerald-50 text-emerald-700 border-emerald-200", icon: CheckCircle2, label: "Posted" },
  failed: { cls: "bg-rose-50 text-rose-700 border-rose-200", icon: XCircle, label: "Failed" },
  pending: { cls: "bg-amber-50 text-amber-700 border-amber-200", icon: Clock, label: "Waiting" },
  posting: { cls: "bg-blue-50 text-blue-700 border-blue-200", icon: Loader2, label: "Posting" }
};

export default function Social() {
  const { blogs, fetchBlogs } = useBlogStore();
  const [accounts, setAccounts] = useState(null);
  const [log, setLog] = useState({ posts: [], counts: {} });
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [shareBlogId, setShareBlogId] = useState("");
  const [sharing, setSharing] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    Promise.all([socialApi.accounts(), socialApi.posts({ limit: 200 })])
      .then(([acc, posts]) => {
        if (!alive) return;
        setAccounts(acc);
        setLog(posts);
      })
      .catch((err) => alive && toast.error(err.message));
    return () => {
      alive = false;
    };
  }, [reload]);

  useEffect(() => {
    if (!blogs.length) fetchBlogs();
  }, [blogs.length, fetchBlogs]);

  const refresh = () => setReload((n) => n + 1);
  const liveBlogs = useMemo(() => blogs.filter((b) => b.isPublished).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)), [blogs]);
  const anyEnabled = accounts?.some((a) => a.enabled);
  const shown = log.posts.filter((p) => filter === "all" || p.status === filter);

  const retry = async (post) => {
    setBusyId(post._id);
    try {
      const updated = await socialApi.retry(post._id);
      setLog((prev) => ({ ...prev, posts: prev.posts.map((p) => (p._id === post._id ? updated : p)) }));
      if (updated.status === "posted") toast.success(`Posted to ${PLATFORM_META[post.platform].label}.`);
      else toast.error(updated.error || "Still failing.");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (post) => {
    if (!window.confirm(`Remove this entry from the log? ${post.status === "posted" ? "The post stays on " + PLATFORM_META[post.platform].label + ", and the blog could then be shared there again." : ""}`)) return;
    setBusyId(post._id);
    try {
      await socialApi.remove(post._id);
      setLog((prev) => ({ ...prev, posts: prev.posts.filter((p) => p._id !== post._id) }));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const shareNow = async () => {
    if (!shareBlogId) return;
    setSharing(true);
    try {
      const { shares, skipped } = await socialApi.share(shareBlogId);
      const posted = shares.filter((s) => s.status === "posted").length;
      const failed = shares.filter((s) => s.status === "failed");
      if (skipped.length) toast.message(`Already posted to ${skipped.map((p) => PLATFORM_META[p].label).join(", ")}, skipped.`);
      if (failed.length) toast.error(`Failed on ${failed.map((s) => PLATFORM_META[s.platform].label).join(", ")}. See the log.`);
      else if (posted) toast.success("Shared.");
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSharing(false);
    }
  };

  const runQueue = async () => {
    setProcessing(true);
    try {
      const { posted, failed } = await socialApi.processQueue();
      toast.success(posted || failed ? `${posted} posted, ${failed} failed.` : "Nothing waiting.");
      refresh();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setProcessing(false);
    }
  };

  if (!accounts) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-blue-600">
            <Share2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-800">Social sharing</h2>
            <p className="text-xs text-slate-500 max-w-2xl">
              When a post goes live (on schedule or when you publish it), it is shared to every platform switched on below, with its cover image and link. Failed
              shares retry automatically for temporary problems; anything else waits for you in the log.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={runQueue}
            disabled={processing}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {processing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            Send waiting now
          </button>
          <button
            type="button"
            onClick={refresh}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      {/* Platforms */}
      <div className="grid gap-6 md:grid-cols-2">
        {ORDER.map((p) => accounts.find((a) => a.platform === p)).filter(Boolean).map((account) => (
          <PlatformCard key={account.platform} account={account} onAccounts={setAccounts} />
        ))}
      </div>

      {/* Share a live post */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Share a live post now</h3>
        <div className="flex flex-wrap gap-2">
          <select
            value={shareBlogId}
            onChange={(e) => setShareBlogId(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-blue-500"
          >
            <option value="">Choose a live post…</option>
            {liveBlogs.map((b) => (
              <option key={b._id} value={b._id}>
                {b.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={shareNow}
            disabled={!shareBlogId || sharing || !anyEnabled}
            className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-blue-500 cursor-pointer disabled:opacity-50"
          >
            {sharing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Share2 className="h-3.5 w-3.5" />}
            Share to all switched-on platforms
          </button>
        </div>
        <p className="text-[11px] text-slate-400">
          {anyEnabled ? "Platforms this post was already shared to are skipped, so nothing is posted twice." : "Connect and switch on a platform first."}
        </p>
      </div>

      {/* Share log */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Share log</h3>
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
            {["all", "posted", "failed", "pending"].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1 text-[11px] font-bold capitalize cursor-pointer ${filter === f ? "bg-white text-slate-800 shadow-xs" : "text-slate-500"}`}
              >
                {f === "pending" ? "Waiting" : f}
                {f !== "all" && log.counts[f] ? ` (${log.counts[f]})` : ""}
              </button>
            ))}
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-xs text-slate-400">
            {log.posts.length ? "Nothing here." : "No shares yet. They appear here when a post goes live."}
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {shown.map((post) => {
              const st = STATUS_STYLE[post.status] || STATUS_STYLE.pending;
              const Icon = st.icon;
              return (
                <div key={post._id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <div className="flex w-32 shrink-0 items-center gap-2 text-xs font-bold text-slate-700">
                    <PlatformDot platform={post.platform} />
                    {PLATFORM_META[post.platform]?.label}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-slate-800">{post.title}</p>
                    <p className="text-[10px] text-slate-400">
                      {post.status === "posted" ? `Posted ${when(post.postedAt)}` : `Queued ${when(post.createdAt)}`}
                      {post.trigger === "manual" ? " · shared by you" : ""}
                      {post.attempts > 1 ? ` · ${post.attempts} tries` : ""}
                    </p>
                    {post.error && post.status !== "posted" && <p className="mt-0.5 break-words text-[11px] text-rose-600">{post.error}</p>}
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                    <Icon className={`h-3 w-3 ${post.status === "posting" ? "animate-spin" : ""}`} />
                    {st.label}
                  </span>
                  <div className="flex items-center gap-1">
                    {post.postUrl && (
                      <a
                        href={post.postUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600"
                        title="Open the post"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                    {(post.status === "failed" || post.status === "pending") && (
                      <button
                        type="button"
                        onClick={() => retry(post)}
                        disabled={busyId === post._id}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 cursor-pointer disabled:opacity-50"
                        title="Retry now"
                      >
                        {busyId === post._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    {post.status !== "posting" && (
                      <button
                        type="button"
                        onClick={() => remove(post)}
                        disabled={busyId === post._id}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer disabled:opacity-50"
                        title="Remove from log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
