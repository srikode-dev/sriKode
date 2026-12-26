import Flag from "../components/ui/Flag.jsx";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Eye,
  FileText,
  MessageSquare,
  Mail,
  TrendingUp,
  TrendingDown,
  Clock,
  ArrowRight,
  User,
  Globe,
  Users,
  Inbox,
  PenLine,
  FileSearch,
  CalendarDays,
  ExternalLink,
  Tags,
} from "lucide-react";
import useAnalyticsStore from "../store/analyticsStore.js";
import useAuthStore from "../store/authStore.js";
import axiosInstance from "../api/axiosInstance.js";
import { emailApi } from "../utils/emailApi.js";
import { getCountryInfo } from "../utils/countryData.js";
import { getClientBaseUrl } from "../utils/urlHelper.js";
import CountUp from "../components/ui/CountUp.jsx";
import GreetingBanner from "../components/GreetingBanner.jsx";
import { thumbUrl } from "../utils/thumb.js";
import Sparkline from "../components/ui/Sparkline.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import { Skeleton, SkeletonCards, SkeletonPanel, SkeletonRows } from "../components/ui/Skeleton.jsx";

const CATEGORY_COLOURS = ["#3b82f6", "#6366f1", "#8b5cf6", "#06b6d4", "#10b981", "#f59e0b", "#ec4899", "#64748b"];
const TOP_CATEGORIES = 6;

const sum = (rows, key) => rows.reduce((n, r) => n + (Number(r[key]) || 0), 0);

// This week against the week before, as a whole percentage (null when there is nothing to compare)
const change = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

const fmtDay = (d) => new Date(d).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

function Trend({ pct }) {
  if (pct === null) return <span className="text-[11px] font-medium text-slate-400">New this week</span>;
  const up = pct >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${up ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
      <Icon className="h-3 w-3" />
      {up ? "+" : ""}
      {pct}% <span className="font-medium opacity-70">vs last week</span>
    </span>
  );
}

function SectionTitle({ icon: Icon, children, link }) {
  return (
    <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-4">
      <h2 className="flex items-center gap-2 text-base font-bold leading-none text-slate-800">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Icon className="h-4 w-4" />
        </span>
        {children}
      </h2>
      {link && (
        <Link to={link.to} className="group flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-500">
          {link.label} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}

export default function Dashboard() {
  const { summary, popularPosts, categories, recentActivity, demographics, loading, fetchAnalytics } = useAnalyticsStore();
  const { user } = useAuthStore();
  const [traffic, setTraffic] = useState(null);
  const [email, setEmail] = useState(null);

  useEffect(() => {
    fetchAnalytics();
    let alive = true;
    axiosInstance
      .get("/analytics/traffic?days=14")
      .then((r) => alive && setTraffic(r.data.series || []))
      .catch(() => alive && setTraffic([]));
    emailApi
      .overview()
      .then((o) => alive && setEmail(o))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [fetchAnalytics]);

  // Last 7 days against the 7 before
  const week = useMemo(() => {
    const rows = traffic || [];
    const last = rows.slice(-7);
    const prev = rows.slice(-14, -7);
    return {
      readers: sum(last, "visitors"),
      readersPct: change(sum(last, "visitors"), sum(prev, "visitors")),
      views: sum(last, "views"),
      viewsPct: change(sum(last, "views"), sum(prev, "views")),
      readersLine: rows.map((r) => r.visitors || 0),
      viewsLine: rows.map((r) => r.views || 0),
      today: rows.length ? rows[rows.length - 1].visitors || 0 : 0,
    };
  }, [traffic]);

  // The next automatic digest, if one is switched on
  const nextDigest = useMemo(() => {
    const st = email?.settings;
    const n = email?.nextRoundups;
    if (!st || !n) return null;
    const dates = [st.roundupWeekly && n.week, st.roundupMonthly && n.month].filter(Boolean).map((d) => new Date(d));
    return dates.length ? new Date(Math.min(...dates)) : null;
  }, [email]);

  const [showAllCats, setShowAllCats] = useState(false);
  const demographicList = useMemo(() => {
    const raw = demographics?.countryViews || [];
    const total = raw.reduce((n, item) => n + (Number(item.views) || 0), 0) || summary.totalViews || 1;
    return raw.slice(0, 5).map((item, idx) => {
      const info = getCountryInfo(item.country || item._id);
      const views = Number(item.views) || 0;
      return { ...info, rank: idx + 1, views, percentage: ((views / total) * 100).toFixed(1) };
    });
  }, [demographics, summary.totalViews]);

  const firstName = (user?.name || "there").split(" ")[0];
  const waiting = (summary.pendingComments || 0) + (summary.unreadContacts || 0);
  const firstLoad = loading && summary.totalBlogs === 0;

  const todayBits = [
    traffic ? `${week.today.toLocaleString()} reader${week.today === 1 ? "" : "s"} today` : null,
    summary.pendingComments ? `${summary.pendingComments} comment${summary.pendingComments === 1 ? "" : "s"} waiting` : null,
    summary.unreadContacts ? `${summary.unreadContacts} new message${summary.unreadContacts === 1 ? "" : "s"}` : null,
    nextDigest ? `next digest ${fmtDay(nextDigest)}` : null,
  ].filter(Boolean);
  if (!firstLoad && !waiting) todayBits.push("inbox all clear");

  const actions = [
    { label: "New post", to: "/blogs/new", icon: PenLine, primary: true },
    { label: "Check content", to: "/content-check", icon: FileSearch },
    { label: "Send digest", to: "/newsletter?tab=digest", icon: CalendarDays },
    { label: "View site", href: getClientBaseUrl(), icon: ExternalLink },
  ];

  const cards = [
    {
      title: "Readers this week",
      value: week.readers,
      icon: Users,
      tone: "text-blue-600 bg-blue-50",
      line: week.readersLine,
      color: "#3b82f6",
      foot: traffic ? <Trend pct={week.readersPct} /> : null,
      to: "/analytics?tab=readers",
    },
    {
      title: "Total views",
      value: summary.totalViews,
      icon: Eye,
      tone: "text-indigo-600 bg-indigo-50",
      line: week.viewsLine,
      color: "#6366f1",
      foot: traffic ? <Trend pct={week.viewsPct} /> : null,
      to: "/analytics",
    },
    {
      title: "Posts",
      value: summary.totalBlogs,
      icon: FileText,
      tone: "text-emerald-600 bg-emerald-50",
      bar: summary.totalBlogs ? summary.publishedBlogs / summary.totalBlogs : 0,
      foot: (
        <span className="text-[11px] font-medium text-slate-400">
          {summary.publishedBlogs} live · {summary.draftBlogs} drafts
        </span>
      ),
      to: "/blogs",
    },
    {
      title: "Waiting for you",
      value: waiting,
      icon: Inbox,
      tone: waiting ? "text-amber-600 bg-amber-50" : "text-emerald-600 bg-emerald-50",
      alert: waiting > 0,
      foot: (
        <span className="text-[11px] font-medium text-slate-400">
          {waiting
            ? `${summary.pendingComments} comment${summary.pendingComments === 1 ? "" : "s"} · ${summary.unreadContacts} message${summary.unreadContacts === 1 ? "" : "s"}`
            : "All caught up"}
        </span>
      ),
      to: summary.pendingComments ? "/inbox?tab=comments" : "/inbox",
    },
  ];

  return (
    <div className="space-y-5">
      {/* ── GREETING: sky, weather, festivals ── */}
      <GreetingBanner firstName={firstName} summary={todayBits} loading={firstLoad} actions={actions} />

      {/* ── NUMBERS ──────────────────────────────────────────────── */}
      {firstLoad ? (
        <SkeletonCards />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                to={card.to}
                className="sk-lift relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                {card.alert && (
                  <span className="absolute right-3 top-3 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
                  </span>
                )}
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-500">{card.title}</p>
                    <div className="mt-2 text-3xl font-black leading-none tracking-tight text-slate-800">
                      {card.title === "Readers this week" && !traffic ? <Skeleton className="h-7 w-16" /> : <CountUp value={card.value} />}
                    </div>
                  </div>
                  <span className={`rounded-xl p-3 ${card.tone}`}>
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="mt-4 flex-1">
                  {card.line ? (
                    <Sparkline values={card.line} color={card.color} height={34} />
                  ) : card.bar !== undefined ? (
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-400 transition-all duration-700" style={{ width: `${card.bar * 100}%` }} />
                    </div>
                  ) : null}
                </div>
                <div className="mt-3">{card.foot}</div>
              </Link>
            );
          })}
        </div>
      )}

      {/* ── MOST READ & CATEGORIES ── */}
      {firstLoad ? (
        <div className="grid gap-5 lg:grid-cols-3 lg:items-start">
          <div className="lg:col-span-2"><SkeletonRows rows={6} thumb /></div>
          <SkeletonPanel height="h-40" />
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
            <SectionTitle icon={TrendingUp} link={{ to: "/blogs", label: "Manage posts" }}>Most read</SectionTitle>
            {popularPosts.length === 0 ? (
              <EmptyState compact icon={FileText} title="No posts yet" text="Your most-read posts will show up here." action={{ label: "Write your first post", to: "/blogs/new" }} />
            ) : (
              <ol className="-mx-2 space-y-0.5">
                {popularPosts.map((post, i) => {
                  const top = popularPosts[0]?.viewCount || 1;
                  return (
                    <li key={post.slug} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-slate-50">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-black ${
                          i === 0 ? "bg-linear-to-br from-blue-600 to-indigo-500 text-white shadow-[0_0_12px_-3px_rgba(59,130,246,0.8)]" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {i + 1}
                      </span>
                      {post.coverImage ? (
                        <img src={thumbUrl(post.coverImage, 120)} alt="" loading="lazy" className="hidden h-10 w-14 shrink-0 rounded-lg border border-slate-200 object-cover sm:block" />
                      ) : (
                        <span className="hidden h-10 w-14 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-linear-to-br from-blue-50 to-indigo-50 text-blue-300 sm:flex">
                          <FileText className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-700 group-hover:text-blue-700">{post.title}</p>
                          {!post.isPublished && <span className="shrink-0 rounded-full border border-amber-100 bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-700">Draft</span>}
                        </div>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div className="h-full rounded-full bg-linear-to-r from-blue-500 to-indigo-400" style={{ width: `${Math.max(3, (post.viewCount / top) * 100)}%` }} />
                          </div>
                          <span className="hidden shrink-0 text-[11px] font-medium text-slate-400 sm:inline">{post.category}</span>
                        </div>
                      </div>
                      <span className="w-14 shrink-0 text-right text-sm font-black tabular-nums text-slate-700">{post.viewCount.toLocaleString()}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Same height as Most read on wide screens: the card fills the row and its list scrolls inside */}
          <div className="relative min-w-0 rounded-2xl border border-slate-200 bg-white shadow-sm max-lg:p-5">
           <div className="flex flex-col lg:absolute lg:inset-0 lg:p-5">
            <SectionTitle icon={Tags}>Categories</SectionTitle>
            {categories.length === 0 ? (
              <EmptyState compact icon={Tags} title="No categories yet" text="Categories appear once posts have one." />
            ) : (
              <>
                <ul className={`space-y-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-2 ${showAllCats ? "max-lg:max-h-80 max-lg:overflow-y-auto max-lg:pr-2" : ""}`}>
                  {[...categories].sort((a, b) => b.count - a.count).map((c, i) => (
                    <li key={c.name} className={!showAllCats && i >= TOP_CATEGORIES ? "max-lg:hidden" : ""}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span className="flex min-w-0 items-center gap-2 font-semibold text-slate-600">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CATEGORY_COLOURS[i % CATEGORY_COLOURS.length] }} />
                          <span className="truncate">{c.name}</span>
                        </span>
                        <span className="text-xs font-bold tabular-nums text-slate-500">
                          {c.count} <span className="font-medium text-slate-400">post{c.count === 1 ? "" : "s"}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, (c.count / (summary.totalBlogs || 1)) * 100)}%`, background: CATEGORY_COLOURS[i % CATEGORY_COLOURS.length] }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex shrink-0 items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-400">
                  <span>{categories.length} categories across {summary.totalBlogs} posts</span>
                  {categories.length > TOP_CATEGORIES && (
                    <button
                      type="button"
                      onClick={() => setShowAllCats((v) => !v)}
                      className="shrink-0 font-bold text-blue-600 hover:underline lg:hidden"
                    >
                      {showAllCats ? "Show top 6" : `Show all ${categories.length}`}
                    </button>
                  )}
                </div>
              </>
            )}
           </div>
          </div>
        </div>
      )}

      {/* ── WHERE READERS ARE ────────────────────────────────────── */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold leading-none text-slate-800">Where readers are</h2>
              <p className="mt-1 text-xs text-slate-400">Top countries by views</p>
            </div>
          </div>
          <Link
            to="/analytics?tab=locations"
            className="group flex items-center gap-1.5 self-start rounded-xl border border-blue-100 bg-blue-50/60 px-3.5 py-2 text-xs font-bold text-blue-600 transition hover:bg-blue-100 sm:self-auto"
          >
            Open the world map <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
          </Link>
        </div>

        {firstLoad ? (
          <SkeletonCards count={5} className="sm:grid-cols-2 lg:grid-cols-5" />
        ) : demographicList.length === 0 ? (
          <EmptyState compact icon={Globe} title="No locations yet" text="Countries show up here as readers visit." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {demographicList.map((c) => (
              <div key={c.code || c.name} className="sk-lift group flex flex-col justify-between rounded-xl border border-slate-100 bg-white p-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600">#{c.rank}</span>
                    <Flag code={c.code} size={28} />
                  </div>
                  <p className="truncate text-sm font-bold text-slate-800 transition group-hover:text-blue-600">{c.name}</p>
                  <p className="mt-0.5 text-xs font-medium text-slate-400">{c.continent}</p>
                </div>
                <div className="mt-4 border-t border-slate-200/60 pt-3">
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-black text-slate-700">{c.views.toLocaleString()} views</span>
                    <span className="font-bold text-blue-600">{c.percentage}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-blue-600 to-indigo-500 transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(4, parseFloat(c.percentage)))}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── LATEST COMMENTS & MESSAGES ───────────────────────────── */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <SectionTitle icon={MessageSquare} link={{ to: "/inbox?tab=comments", label: "All comments" }}>Latest comments</SectionTitle>
          {recentActivity.comments.length === 0 ? (
            <EmptyState compact tone="green" icon={MessageSquare} title="No comments yet" text="New comments from readers will land here." />
          ) : (
            <div className="space-y-3">
              {recentActivity.comments.map((comment) => (
                <div key={comment._id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/40 p-3 transition hover:border-blue-100 hover:bg-blue-50/30">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-blue-500 to-indigo-500 text-xs font-bold uppercase text-white">
                    {comment.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-700">{comment.name}</span>
                      <span className="flex items-center gap-1 text-[10px] font-medium text-slate-400">
                        <Clock className="h-3 w-3" />
                        {new Date(comment.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-400">
                      On <span className="italic">{comment.blogId?.title || "a deleted post"}</span>
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600">“{comment.text}”</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <SectionTitle icon={Mail} link={{ to: "/inbox", label: "Inbox" }}>Latest messages</SectionTitle>
          {recentActivity.contacts.length === 0 ? (
            <EmptyState compact tone="green" icon={Mail} title="No messages yet" text="Messages from the contact form will land here." />
          ) : (
            <div className="space-y-3">
              {recentActivity.contacts.map((contact) => (
                <div key={contact._id} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/40 p-3 transition hover:border-violet-100 hover:bg-violet-50/30">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-violet-100 bg-violet-50 text-violet-600">
                    <User className="h-4 w-4" />
                  </div>
                  <div className="w-full min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-700">{contact.name}</span>
                      <span className="text-[10px] font-medium text-slate-400">{new Date(contact.createdAt).toLocaleDateString()}</span>
                    </div>
                    <p className="truncate text-xs font-semibold text-slate-500">{contact.subject}</p>
                    {!contact.isRead && (
                      <span className="mt-2 inline-block rounded-full border border-blue-100 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-600">New</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
