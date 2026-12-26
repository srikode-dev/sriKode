import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  CalendarDays, ChevronLeft, ChevronRight, Edit2, ExternalLink, Eye, FileText, CalendarClock,
  X, Plus, SlidersHorizontal, Upload, Images, PenLine
} from "lucide-react";
import { toast } from "sonner";
import useBlogStore from "../store/blogStore.js";
import PageHeader from "../components/ui/PageHeader.jsx";
import PageTabs from "../components/PageTabs.jsx";
import { useTab } from "../utils/useTab.js";
import QuickScheduleModal from "../components/QuickScheduleModal.jsx";
import StartFreshPanel from "../components/StartFreshPanel.jsx";
import MoveQueuePanel from "../components/MoveQueuePanel.jsx";
import { getClientBaseUrl } from "../utils/urlHelper.js";
import { thumbUrl } from "../utils/thumb.js";

// ── Dates (all in the admin's own timezone) ─────────────────────────────────────

const pad = (n) => String(n).padStart(2, "0");
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // weeks start on Monday
// Tabs: the calendar itself, and the tools for adding and managing scheduled posts (?tab=tools)
const TAB_IDS = [{ id: "view" }, { id: "tools" }];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const timeLabel = (d) => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const monthLabel = (d) => d.toLocaleDateString(undefined, { month: "long", year: "numeric" });

// ── Post status ─────────────────────────────────────────────────────────────────

/** Where a post sits on the calendar: live posts on the day they went live, queued ones on their go-live day. */
const placePost = (blog) => {
  if (blog.isPublished) return { status: "live", at: new Date(blog.createdAt) };
  if (blog.scheduledAt) return { status: "scheduled", at: new Date(blog.scheduledAt) };
  if (blog.pausedScheduleAt) return { status: "paused", at: new Date(blog.pausedScheduleAt) };
  return { status: "draft", at: null };
};

const STATUS = {
  live: { label: "Live", chip: "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100", dot: "bg-emerald-500", pill: "bg-emerald-50 text-emerald-700 border-emerald-100" },
  scheduled: { label: "Scheduled", chip: "border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100", dot: "bg-indigo-500", pill: "bg-indigo-50 text-indigo-700 border-indigo-100" },
  paused: { label: "Paused", chip: "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100", dot: "bg-amber-500", pill: "bg-amber-50 text-amber-700 border-amber-100" },
  draft: { label: "Draft", chip: "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100", dot: "bg-slate-400", pill: "bg-slate-50 text-slate-600 border-slate-200" }
};

const postLink = (blog) =>
  `${getClientBaseUrl()}/blog/${blog.slug}${!blog.isPublished && blog.previewToken ? `?preview=${blog.previewToken}` : ""}`;

// ── Small pieces ────────────────────────────────────────────────────────────────

function PostChip({ item, onOpen, compact = false, stacked = false }) {
  const s = STATUS[item.status];
  const draggable = item.status === "scheduled";
  return (
    <button
      type="button"
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", item.blog._id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={(e) => {
        e.stopPropagation();
        onOpen(item);
      }}
      title={`${item.blog.title} · ${s.label} · ${timeLabel(item.at)}${draggable ? " · drag to another day to move it" : ""}`}
      className={`group flex w-full rounded-md border text-left font-medium leading-tight transition ${s.chip} ${draggable ? "cursor-grab active:cursor-grabbing" : ""} ${
        stacked ? "flex-col gap-0.5 px-2 py-1.5 text-xs" : "items-center gap-1.5 px-1.5 py-1 text-[11px]"
      }`}
    >
      {stacked ? (
        <>
          <span className="flex items-center gap-1.5 text-[10px] tabular-nums opacity-70">
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} /> {timeLabel(item.at)}
          </span>
          <span className="line-clamp-3">{item.blog.title}</span>
        </>
      ) : (
        <>
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${s.dot}`} />
      {!compact && <span className="shrink-0 tabular-nums opacity-70">{timeLabel(item.at)}</span>}
      <span className="min-w-0 truncate">{item.blog.title}</span>
        </>
      )}
    </button>
  );
}

function Thumb({ blog }) {
  return blog.coverImage ? (
    <img src={thumbUrl(blog.coverImage, 320)} alt="" className="h-32 w-full rounded-xl border border-slate-200 bg-slate-100 object-cover" />
  ) : (
    <div className="flex h-24 w-full items-center justify-center rounded-xl border border-dashed border-slate-200 bg-linear-to-br from-blue-50 to-indigo-50 text-xs text-slate-400">
      No cover picture yet
    </div>
  );
}

/** Details of one post, opened by clicking it on the calendar. */
function PostDetails({ item, onClose, onReschedule }) {
  const { blog, status, at } = item;
  const s = STATUS[status];
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="sk-pop w-full max-w-md overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${s.pill}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} /> {s.label}
            </span>
            <h3 className="mt-2 text-sm font-bold leading-snug text-slate-900">{blog.title}</h3>
            {at && (
              <p className="mt-1 text-xs text-slate-500">
                {status === "live" ? "Went live" : status === "paused" ? "Was going live" : "Goes live"}{" "}
                {at.toLocaleString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" })}
              </p>
            )}
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-3 px-5 py-4">
          <Thumb blog={blog} />
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {blog.category && <span className="rounded-md bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">{blog.category}</span>}
            {status === "live" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">
                <Eye className="h-3 w-3" /> {(blog.viewCount || 0).toLocaleString()} views
              </span>
            )}
            {blog.readingTime ? <span className="rounded-md bg-slate-100 px-2 py-0.5 text-slate-600">{blog.readingTime} min read</span> : null}
          </div>
          {blog.excerpt && <p className="line-clamp-3 text-xs leading-relaxed text-slate-500">{blog.excerpt}</p>}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3">
          <Link to={`/blogs/edit/${blog._id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
            <Edit2 className="h-3.5 w-3.5" /> Edit post
          </Link>
          <a href={postLink(blog)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
            <ExternalLink className="h-3.5 w-3.5" /> {status === "live" ? "View on site" : "Preview"}
          </a>
          {status !== "live" && (
            <button onClick={() => onReschedule(blog)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <CalendarClock className="h-3.5 w-3.5" /> {status === "scheduled" ? "Change date" : "Set a date"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Page ────────────────────────────────────────────────────────────────────────

export default function Calendar() {
  const { blogs, loading, fetchBlogs, updateBlog } = useBlogStore();
  const [tab, selectTab] = useTab(TAB_IDS);
  const [view, setView] = useState(() => (typeof window !== "undefined" && window.innerWidth < 768 ? "list" : "month"));
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [shown, setShown] = useState({ live: true, scheduled: true, paused: true });
  const [open, setOpen] = useState(null);
  const [scheduleTarget, setScheduleTarget] = useState(null);
  const [dragOver, setDragOver] = useState(null);
  const [dayOpen, setDayOpen] = useState(null); // phones: the day tapped in the month grid
  const [queueVersion, setQueueVersion] = useState(0); // re-reads the pause counts after queue changes
  const queueChanged = () => {
    fetchBlogs();
    setQueueVersion((v) => v + 1);
  };

  useEffect(() => {
    fetchBlogs();
  }, [fetchBlogs]);

  const today = startOfDay(new Date());
  const todayKey = dayKey(today);

  const placed = useMemo(
    () =>
      blogs
        .map((blog) => ({ blog, ...placePost(blog) }))
        .sort((a, b) => (a.at && b.at ? a.at - b.at : 0)),
    [blogs]
  );
  const drafts = placed.filter((p) => p.status === "draft");
  const byDay = useMemo(() => {
    const map = new Map();
    for (const p of placed) {
      if (!p.at || !shown[p.status]) continue;
      const k = dayKey(p.at);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(p);
    }
    return map;
  }, [placed, shown]);

  // The days on screen for the current view
  const days = useMemo(() => {
    if (view === "week") {
      const start = startOfWeek(cursor);
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    if (view === "list") {
      const count = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
      return Array.from({ length: count }, (_, i) => addDays(first, i));
    }
    const start = startOfWeek(first);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const weeks = Math.ceil((((first.getDay() + 6) % 7) + last.getDate()) / 7);
    return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));
  }, [view, cursor]);

  const inRange = days.filter((d) => view === "week" || d.getMonth() === cursor.getMonth());
  const counts = { live: 0, scheduled: 0, paused: 0 };
  for (const p of placed) {
    if (p.at && inRange.some((d) => dayKey(d) === dayKey(p.at))) counts[p.status] += 1;
  }
  const emptyAhead = inRange.filter((d) => d >= today && !(byDay.get(dayKey(d)) || []).length).length;

  const move = (n) => {
    if (view === "week") setCursor((c) => addDays(c, n * 7));
    else setCursor((c) => new Date(c.getFullYear(), c.getMonth() + n, 1));
  };
  const title =
    view === "week"
      ? `${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
      : monthLabel(cursor);

  // Drag a scheduled post onto another future day: same time of day, new date
  const dropOn = async (day, e) => {
    e.preventDefault();
    setDragOver(null);
    const id = e.dataTransfer.getData("text/plain");
    const item = placed.find((p) => p.blog._id === id);
    if (!item || item.status !== "scheduled") return;
    if (dayKey(day) === dayKey(item.at)) return;
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), item.at.getHours(), item.at.getMinutes());
    if (next <= new Date()) {
      toast.error("Pick a day that hasn't passed yet.");
      return;
    }
    const res = await updateBlog(id, { isPublished: false, scheduledAt: next.toISOString() });
    if (res.success) toast.success(`Moved to ${next.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}, ${timeLabel(next)}`);
    else toast.error(res.message || "Couldn't move the post.");
  };
  const dropProps = (day) =>
    day < today
      ? {}
      : {
          onDragOver: (e) => {
            e.preventDefault();
            setDragOver(dayKey(day));
          },
          onDragLeave: () => setDragOver(null),
          onDrop: (e) => dropOn(day, e)
        };

  const tabs = [
    { id: "view", label: "Calendar", icon: CalendarDays, hint: "See what goes out when" },
    { id: "tools", label: "Schedule tools", icon: SlidersHorizontal, hint: "Add, pause, move or back up posts", badge: drafts.length }
  ];

  return (
    <div className="space-y-4">
      <PageHeader icon={CalendarDays} title="Calendar" desc="Your posts by the day they go live.">
        <Link to="/blogs/bulk" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
          <Upload className="h-4 w-4 text-blue-600" /> Upload posts
        </Link>
        <Link to="/blogs/new" className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700">
          <Plus className="h-4 w-4" /> New post
        </Link>
      </PageHeader>

      <PageTabs tabs={tabs} current={tab} onSelect={selectTab} label="Calendar" />

      {tab.id === "view" ? (
        <div key="view" className="sk-up space-y-3">
          <div className={`overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm ${loading && !blogs.length ? "animate-pulse" : ""}`}>
            {/* Month / week navigation and view switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3">
              <div className="flex items-center gap-2">
                <button onClick={() => move(-1)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50" aria-label="Previous">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button onClick={() => move(1)} className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50" aria-label="Next">
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button onClick={() => setCursor(today)} className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Today
                </button>
                <h3 className="ml-1 text-base font-bold text-slate-900">{title}</h3>
              </div>
              <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs font-semibold">
                {[
                  ["month", "Month"],
                  ["week", "Week"],
                  ["list", "List"]
                ].map(([k, label]) => (
                  <button
                    key={k}
                    onClick={() => setView(k)}
                    className={`rounded-md px-3 py-1 transition ${view === k ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Key: click to hide or show a kind of post */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-slate-100 bg-slate-50/60 px-3 py-2 text-[11px]">
              {["live", "scheduled", "paused"]
                .filter((k) => k !== "paused" || counts.paused > 0)
                .map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setShown((s) => ({ ...s, [k]: !s[k] }))}
                    title={shown[k] ? `Hide ${STATUS[k].label.toLowerCase()} posts` : `Show ${STATUS[k].label.toLowerCase()} posts`}
                    className={`inline-flex items-center gap-1.5 font-semibold transition ${shown[k] ? "text-slate-700" : "text-slate-400 line-through"}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${shown[k] ? STATUS[k].dot : "bg-slate-300"}`} />
                    {k === "scheduled" ? "Goes live by itself" : k === "live" ? "Live" : "Paused"}
                    <span className="tabular-nums text-slate-400">{counts[k]}</span>
                  </button>
                ))}
              <span className="ml-auto hidden text-slate-400 sm:inline">
                {emptyAhead > 0 ? `${emptyAhead} upcoming ${emptyAhead === 1 ? "day" : "days"} without a post · ` : ""}Drag a blue post to move it
              </span>
            </div>

        {(view === "list" || view === "week") && (
          <ul className={`divide-y divide-slate-100 ${view === "week" ? "md:hidden" : ""}`}>
            {days.map((d) => {
              const items = byDay.get(dayKey(d)) || [];
              const isToday = dayKey(d) === todayKey;
              const empty = !items.length;
              if (empty && d < today) return null;
              return (
                <li key={dayKey(d)} className={`flex gap-3 px-3 py-2.5 sm:px-4 ${isToday ? "bg-blue-50/60" : ""}`} {...dropProps(d)}>
                  <div className="w-12 shrink-0 text-center">
                    <div className="text-[10px] font-semibold uppercase text-slate-400">{d.toLocaleDateString(undefined, { weekday: "short" })}</div>
                    <div className={`mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${isToday ? "bg-blue-600 text-white" : "text-slate-800"}`}>{d.getDate()}</div>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1 self-center">
                    {empty ? (
                      <p className={`rounded-md border border-dashed px-2 py-1 text-[11px] text-slate-400 ${dragOver === dayKey(d) ? "border-indigo-400 bg-indigo-50" : "border-slate-200"}`}>No post yet</p>
                    ) : (
                      items.map((item) => <PostChip key={item.blog._id} item={item} onOpen={setOpen} />)
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {view !== "list" && (
          <div className={view === "week" ? "hidden md:block" : ""}>
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[10px] font-bold uppercase tracking-wide text-slate-500">
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2">{w}</div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const k = dayKey(d);
                const items = byDay.get(k) || [];
                const outside = view === "month" && d.getMonth() !== cursor.getMonth();
                const isToday = k === todayKey;
                const past = d < today;
                const limit = view === "week" ? 99 : 3;
                return (
                  <div
                    key={k}
                    {...dropProps(d)}
                    className={`relative border-b border-r border-slate-100 p-1 sm:p-1.5 ${view === "week" ? "min-h-[16rem]" : "min-h-[5.5rem] sm:min-h-[7rem]"} ${
                      outside ? "bg-slate-50/70" : past ? "bg-white" : "bg-white"
                    } ${dragOver === k ? "bg-indigo-50 ring-2 ring-inset ring-indigo-300" : ""}`}
                  >
                    <div className="mb-1 flex items-center justify-between">
                      <span
                        className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${
                          isToday ? "bg-blue-600 text-white" : outside ? "text-slate-300" : past ? "text-slate-400" : "text-slate-700"
                        }`}
                      >
                        {d.getDate()}
                      </span>
                      {view === "week" && <span className="text-[10px] text-slate-400">{d.toLocaleDateString(undefined, { month: "short" })}</span>}
                    </div>
                    {view === "month" && items.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDayOpen({ day: d, items })}
                        className="absolute inset-0 flex items-end justify-center gap-1 pb-2 lg:hidden"
                        aria-label={`${items.length} ${items.length === 1 ? "post" : "posts"} on ${d.toLocaleDateString(undefined, { day: "numeric", month: "long" })}`}
                      >
                        {items.slice(0, 3).map((item) => (
                          <span key={item.blog._id} className={`h-2 w-2 rounded-full ${STATUS[item.status].dot}`} />
                        ))}
                        {items.length > 3 && <span className="text-[9px] font-bold leading-none text-slate-500">+{items.length - 3}</span>}
                      </button>
                    )}
                    <div className={`space-y-1 ${view === "month" ? "hidden lg:block" : ""}`}>
                      {items.slice(0, limit).map((item) => (
                        <PostChip key={item.blog._id} item={item} onOpen={setOpen} compact={view === "month"} stacked={view === "week"} />
                      ))}
                      {items.length > limit && (
                        <button
                          onClick={() => {
                            setCursor(d);
                            setView("week");
                          }}
                          className="w-full rounded-md px-1.5 text-left text-[10px] font-semibold text-blue-600 hover:underline"
                        >
                          +{items.length - limit} more
                        </button>
                      )}
                      {!items.length && !past && !outside && (
                        <div className={`hidden h-6 rounded-md border border-dashed lg:block ${dragOver === k ? "border-indigo-400" : "border-slate-200"}`} title="No post on this day yet" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
          </div>

          {drafts.length > 0 && (
            <button
              type="button"
              onClick={() => selectTab("tools")}
              className="flex w-full items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-left text-xs text-amber-900 hover:bg-amber-50"
            >
              <FileText className="h-4 w-4 shrink-0" />
              {drafts.length} {drafts.length === 1 ? "draft has" : "drafts have"} no date yet, so {drafts.length === 1 ? "it isn't" : "they aren't"} on the calendar.
              <span className="ml-auto font-bold">Give them a date →</span>
            </button>
          )}
        </div>
      ) : (
        <div key="tools" className="sk-up space-y-4">
          {/* Add posts */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">Add posts</h3>
            <p className="mt-0.5 text-xs text-slate-500">Write one, upload many at once, then add their pictures.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                { to: "/blogs/bulk", icon: Upload, title: "Upload posts", text: "Paste or upload a file of posts and schedule them.", tone: "bg-blue-50 text-blue-600" },
                { to: "/images", icon: Images, title: "Add pictures", text: "Covers and figures for upcoming posts, soonest first.", tone: "bg-indigo-50 text-indigo-600" },
                { to: "/blogs/new", icon: PenLine, title: "Write a post", text: "Open the editor for a single post.", tone: "bg-emerald-50 text-emerald-600" }
              ].map(({ to, icon: Icon, title: t, text, tone }) => (
                <Link key={to} to={to} className="group flex items-start gap-3 rounded-xl border border-slate-200 p-4 transition hover:border-blue-200 hover:bg-blue-50/30">
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-slate-800 group-hover:text-blue-700">{t}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{text}</span>
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Queue */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <MoveQueuePanel blogs={blogs} onChange={queueChanged} />
            <StartFreshPanel key={`fresh-${queueVersion}-${blogs.length}`} onChange={queueChanged} />
          </div>

          {/* Drafts without a date */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              Drafts without a date
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">{drafts.length}</span>
            </h3>
            {drafts.length ? (
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {drafts.map(({ blog }) => (
                  <li key={blog._id} className="flex items-center gap-2 rounded-lg border border-slate-100 px-3 py-2">
                    <span className="min-w-0 flex-1 truncate text-xs text-slate-700" title={blog.title}>{blog.title}</span>
                    <button onClick={() => setScheduleTarget(blog)} className="shrink-0 rounded-md bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100">
                      Set date
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Every post has a date.</p>
            )}
          </section>
        </div>
      )}

      {dayOpen && createPortal(
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/50 backdrop-blur-sm lg:hidden" onClick={() => setDayOpen(null)}>
          <div className="sk-pop w-full rounded-t-2xl border border-slate-200 bg-white p-4 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                {dayOpen.day.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
              </h3>
              <button onClick={() => setDayOpen(null)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              {dayOpen.items.map((item) => (
                <PostChip
                  key={item.blog._id}
                  item={item}
                  stacked
                  onOpen={(it) => {
                    setDayOpen(null);
                    setOpen(it);
                  }}
                />
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}
      {open && (
        <PostDetails
          item={open}
          onClose={() => setOpen(null)}
          onReschedule={(blog) => {
            setOpen(null);
            setScheduleTarget(blog);
          }}
        />
      )}
      {scheduleTarget && <QuickScheduleModal blog={scheduleTarget} onClose={() => setScheduleTarget(null)} />}
    </div>
  );
}
