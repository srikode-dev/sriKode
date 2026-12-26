import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Upload,
  Sparkles,
  CalendarClock,
  Play,
  Square,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  Image as ImageIcon,
  FileText,
  Trash2,
  Images,
} from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import useBlogStore from "../store/blogStore.js";
import StartFreshPanel from "../components/StartFreshPanel.jsx";
import MoveQueuePanel from "../components/MoveQueuePanel.jsx";
import {
  parseBlogSources,
  slugifyTitle,
  formatIst,
  toBlogPayload,
  pendingInlineImages,
} from "../utils/bulkImport.js";
import SlotsEditor from "../components/SlotsEditor.jsx";
import { slotsApi, FREQUENCIES, istDate, istTime, slotIso, timeLabel, usedDays, suggestSlotStart, planDays } from "../utils/publishSlots.js";

const STATUS_STYLES = {
  ready: "bg-slate-50 text-slate-600 border-slate-200",
  exists: "bg-amber-50 text-amber-700 border-amber-200",
  invalid: "bg-rose-50 text-rose-700 border-rose-200",
  working: "bg-blue-50 text-blue-700 border-blue-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partial: "bg-amber-50 text-amber-700 border-amber-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
};

const STATUS_LABELS = {
  ready: "Ready",
  exists: "Already exists – skipped",
  invalid: "Can't parse",
  working: "Working…",
  done: "Scheduled",
  partial: "Scheduled · add images",
  failed: "Failed",
};

export default function BulkImport() {
  const { blogs, fetchBlogs } = useBlogStore();
  const [queueVersion, setQueueVersion] = useState(0); // bumps after queue changes so the side panels re-read their counts
  const navigate = useNavigate();
  const [rawText, setRawText] = useState("");
  const [items, setItems] = useState([]);
  const [startDate, setStartDate] = useState("");
  // Publishing slot (e.g. Morning 10:00 / Evening 16:00 IST), frequency and gap filling for this batch
  const [slots, setSlots] = useState([]);
  const [slotId, setSlotId] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [fillGaps, setFillGaps] = useState(false);
  const [editingSlots, setEditingSlots] = useState(false);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    // Default start = the day after the last post already queued in the first slot
    Promise.all([fetchBlogs(), slotsApi.get()])
      .then(([, loaded]) => {
        setSlots(loaded);
        setSlotId((current) => current || loaded[0]?.id || "");
        if (loaded[0]) setStartDate((current) => current || suggestSlotStart(useBlogStore.getState().blogs, loaded[0]));
      })
      .catch((err) => toast.error(err.message));
  }, [fetchBlogs]);

  const slot = slots.find((s) => s.id === slotId) || slots[0];
  // Re-suggest the start date whenever the slot or gap filling changes
  const pickSlot = (next, nextFillGaps = fillGaps) => {
    setSlotId(next.id);
    setStartDate(suggestSlotStart(blogs, next, { fillGaps: nextFillGaps }));
  };

  const existingSlugs = useMemo(() => new Set(blogs.map((b) => b.slug)), [blogs]);

  // Go-live times for this batch, in file order: in the chosen slot, honouring the frequency, never on a day
  // that already has a post in that slot (existing queue, or a blog from this import already saved/planned).
  const schedule = useMemo(() => {
    const map = {};
    if (!slot) return map;
    const used = usedDays(blogs, slot.time);
    items.forEach((item) => {
      const fixed = item.scheduledAt || item.plannedAt;
      if (fixed) {
        map[item.key] = fixed;
        if (istTime(fixed) === slot.time) used.add(istDate(fixed));
      }
    });
    if (!startDate) return map;
    const pending = items.filter((item) => !map[item.key] && ["ready", "failed"].includes(item.status));
    const days = planDays({ start: startDate, count: pending.length, used, frequency });
    pending.forEach((item, i) => {
      if (days[i]) map[item.key] = slotIso(days[i], slot.time);
    });
    return map;
  }, [items, startDate, blogs, slot, frequency]);

  const updateItem = (key, patch) =>
    setItems((prev) => prev.map((item) => (item.key === key ? { ...item, ...patch } : item)));

  const handleParse = (text = rawText) => {
    const results = parseBlogSources(text);
    if (results.length === 0) {
      toast.error("No blogs found. Paste markdown that starts with --- and a title: line.");
      return;
    }
    const seen = new Set();
    const next = results.map(({ index, parsed, error }) => {
      const key = `${Date.now()}-${index}`;
      if (error || !parsed) return { key, parsed: null, status: "invalid", message: error };
      const slug = slugifyTitle(parsed.slug || parsed.title);
      const duplicate = existingSlugs.has(slug) || seen.has(slug);
      seen.add(slug);
      return {
        key,
        parsed,
        slug,
        status: duplicate ? "exists" : "ready",
        message: duplicate ? "A blog with this slug already exists" : "",
        imageCount: (parsed.coverImage ? 0 : 1) + pendingInlineImages(parsed.content).length,
      };
    });
    setItems(next);
    const ready = next.filter((i) => i.status === "ready").length;
    toast.success(`Found ${next.length} blog${next.length === 1 ? "" : "s"}, ${ready} ready to schedule.`);
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const texts = await Promise.all(files.map((f) => f.text()));
    const combined = texts.join("\n\n");
    setRawText(combined);
    handleParse(combined);
  };

  const removeItem = (key) => setItems((prev) => prev.filter((i) => i.key !== key));

  const handleRun = async () => {
    const queue = items.filter((i) => i.status === "ready" || i.status === "failed");
    if (!queue.length) {
      toast.info("Nothing to import.");
      return;
    }
    if (!startDate) {
      toast.error("Pick a start date first.");
      return;
    }

    // Freeze each blog's slot for this run so the list doesn't reshuffle as posts are saved
    const slots = { ...schedule };
    setItems((prev) => prev.map((i) => (slots[i.key] && queue.some((q) => q.key === i.key) ? { ...i, plannedAt: slots[i.key] } : i)));
    stopRef.current = false;
    setRunning(true);
    let created = 0;
    let imagesNeeded = 0;

    for (const item of queue) {
      if (stopRef.current) break;
      const scheduledAt = slots[item.key];
      updateItem(item.key, { status: "working", message: "Saving & scheduling…" });
      try {
        const { data } = await axiosInstance.post(
          "/blogs/admin/post",
          toBlogPayload(item.parsed, scheduledAt)
        );
        created++;
        const missing = item.imageCount || 0;
        imagesNeeded += missing;
        updateItem(item.key, {
          status: missing ? "partial" : "done",
          scheduledAt: data.blog?.scheduledAt || scheduledAt,
          blogId: data.blog?._id,
          message: missing ? `${missing} image${missing === 1 ? "" : "s"} to add in Image Studio.` : "",
        });
      } catch (err) {
        const message = err.response?.data?.message || err.message || "Could not save this blog";
        updateItem(item.key, { status: "failed", plannedAt: null, message });
      }
    }

    // Blogs skipped by "Stop" go back to Ready and get a fresh slot next time
    setItems((prev) => prev.map((i) => (i.status === "working" || (i.status === "ready" && i.plannedAt) ? { ...i, status: "ready", plannedAt: null, message: "" } : i)));
    setRunning(false);
    fetchBlogs();
    toast.success(
      stopRef.current ? `Stopped. ${created} blog(s) scheduled.` : `Done! ${created} blog(s) scheduled.`,
      imagesNeeded
        ? { description: `${imagesNeeded} image(s) to add.`, action: { label: "Open Image Studio", onClick: () => navigate("/images") } }
        : undefined
    );
  };

  const counts = items.reduce((acc, i) => ({ ...acc, [i.status]: (acc[i.status] || 0) + 1 }), {});
  const toCreate = (counts.ready || 0) + (counts.failed || 0);
  const imagesToMake = items
    .filter((i) => i.status === "ready" || i.status === "failed")
    .reduce((sum, i) => sum + (i.imageCount || 0), 0);
  const lastSlot = Object.values(schedule).sort().pop();

  const firstSlot = Object.values(schedule).sort()[0];
  const doneCount = (counts.done || 0) + (counts.partial || 0);

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      {/* Sticky Top Header Banner (matches the article editor) */}
      <div className="sticky top-0 z-20 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white/95 backdrop-blur-md border border-slate-200/90 p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/blogs"
            className="rounded-xl border border-slate-200 hover:bg-slate-100 p-2.5 text-slate-650 transition cursor-pointer shadow-2xs"
            title="Back to Articles"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-none">Bulk Import & Schedule</h2>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <CalendarClock className="h-3 w-3" />
                {slot ? `${slot.name} · ${timeLabel(slot.time)} IST · ${FREQUENCIES.find((f) => f.id === frequency)?.label}` : "Loading slots…"}
              </span>
              {running && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Importing {doneCount}/{doneCount + toCreate}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
              <span>{items.length} {items.length === 1 ? "Blog" : "Blogs"} loaded</span>
              <span>•</span>
              <span>{toCreate} to schedule</span>
              <span>•</span>
              <span>{imagesToMake} {imagesToMake === 1 ? "image" : "images"}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to="/images"
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs active:scale-[0.98] transition cursor-pointer"
          >
            <Images className="h-3.5 w-3.5 text-indigo-600" />
            <span>Image Studio</span>
          </Link>
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.txt,.json,.markdown"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={running}
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5 text-blue-600" />
            <span>Upload .md / .txt / .json</span>
          </button>

          {running ? (
            <button
              type="button"
              onClick={() => (stopRef.current = true)}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/20 active:scale-[0.98] transition cursor-pointer"
            >
              <Square className="h-4 w-4" />
              <span>Stop after current blog</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!toCreate}
              onClick={handleRun}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Play className="h-4 w-4" />
              <span>Import & Schedule {toCreate || ""} {toCreate === 1 ? "Blog" : "Blogs"}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left: input and list */}
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-blue-50/70 border border-blue-100 p-3.5 rounded-2xl text-xs text-blue-800">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-blue-600" />
                <span>
                  Paste <strong>one or many</strong> blogs generated by ChatGPT or Claude, or upload your blogs file. Each blog starts with <code className="font-mono font-bold">---</code> and a <code className="font-mono font-bold">title:</code> line.
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Raw Markdown Content
              </label>
              <textarea
                rows={items.length ? 6 : 13}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                disabled={running}
                placeholder={"Paste your blogs here...\n\n---\ntitle: \"First blog\"\n...\n---\n\n---\ntitle: \"Second blog\"\n..."}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50/40 p-4 text-xs font-mono text-slate-800 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/10 transition resize-none disabled:opacity-60"
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>{rawText.length.toLocaleString()} characters</span>
              <button
                type="button"
                disabled={running || !rawText.trim()}
                onClick={() => handleParse()}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Sparkles className="h-4 w-4" />
                Read Blogs
              </button>
            </div>
          </div>

          {/* Blog list */}
          {items.length > 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Import Queue ({items.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(counts).map(([status, n]) => (
                    <span key={status} className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${STATUS_STYLES[status]}`}>
                      {n} {STATUS_LABELS[status].toLowerCase()}
                    </span>
                  ))}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-5 py-3">#</th>
                      <th className="px-3 py-3">Article</th>
                      <th className="px-3 py-3">Goes Live (IST)</th>
                      <th className="px-3 py-3">Images</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-5 py-3" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {items.map((item, idx) => (
                      <tr key={item.key} className="align-top hover:bg-slate-50/50 transition">
                        <td className="px-5 py-3.5 text-xs font-bold text-slate-400">{idx + 1}</td>
                        <td className="px-3 py-3.5">
                          <div className="font-bold text-slate-800 leading-snug">{item.parsed?.title || "—"}</div>
                          {item.parsed && (
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {item.parsed.category} · {item.parsed.difficulty} · {item.parsed.content.length} blocks · {item.parsed.faq.length} FAQs
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 text-xs font-semibold text-slate-600">
                          {schedule[item.key] ? formatIst(schedule[item.key]) : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-3 py-3.5">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                            <ImageIcon className="h-3 w-3" /> {item.imageCount ?? 0}
                          </span>
                        </td>
                        <td className="px-3 py-3.5">
                          <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${STATUS_STYLES[item.status]}`}>
                            {item.status === "working" && <Loader2 className="h-3 w-3 animate-spin" />}
                            {item.status === "done" && <CheckCircle2 className="h-3 w-3" />}
                            {(item.status === "failed" || item.status === "invalid") && <XCircle className="h-3 w-3" />}
                            {(item.status === "partial" || item.status === "exists") && <AlertTriangle className="h-3 w-3" />}
                            {STATUS_LABELS[item.status]}
                          </span>
                          {item.message && <div className="mt-1 max-w-xs text-[11px] text-slate-500">{item.message}</div>}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          {item.blogId ? (
                            <Link
                              to={`/blogs/edit/${item.blogId}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-blue-600 transition"
                            >
                              Open
                            </Link>
                          ) : (
                            !running &&
                            item.status !== "working" && (
                              <button
                                type="button"
                                onClick={() => removeItem(item.key)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer"
                                title="Remove from this import"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-4 sm:p-5 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-sm font-bold text-blue-900">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <span>How bulk import works</span>
              </div>
              <p className="mt-1 text-xs text-blue-700/80 leading-relaxed">
                Paste or upload your blogs and click <strong>Read Blogs</strong>. Check the queue, then click <strong>Import &amp; Schedule</strong>.
                Each blog is saved as a scheduled post, in the publishing slot you pick (for example Morning 10:00 AM or Evening 4:00 PM). Then add all the images on one screen in <strong>Image Studio</strong>.
                Blogs whose slug already exists are skipped, so re-importing a file never creates duplicates.
              </p>
            </div>
          )}
        </div>

        {/* Right sidebar: schedule + images */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Schedule</h3>
              {!editingSlots && (
                <button
                  type="button"
                  disabled={running || !slots.length}
                  onClick={() => setEditingSlots(true)}
                  className="text-[11px] font-bold text-indigo-600 hover:underline cursor-pointer disabled:opacity-40"
                >
                  Edit slots
                </button>
              )}
            </div>

            {editingSlots ? (
              <SlotsEditor
                slots={slots}
                onCancel={() => setEditingSlots(false)}
                onSaved={(saved) => {
                  setSlots(saved);
                  setEditingSlots(false);
                  fetchBlogs(); // queued posts may have moved to a new time
                  const keep = saved.find((s) => s.id === slotId) || saved[0];
                  if (keep) pickSlot(keep);
                }}
              />
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">Publishing slot</label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {slots.map((s) => {
                    const queued = usedDays(blogs, s.time);
                    const last = [...queued].sort().pop();
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={running}
                        onClick={() => pickSlot(s)}
                        className={`rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-60 ${
                          slot?.id === s.id ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/15" : "border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <span className="block text-xs font-bold text-slate-800">{s.name}</span>
                        <span className="block text-[11px] font-semibold text-indigo-700">{timeLabel(s.time)} IST</span>
                        <span className="block text-[10px] text-slate-400">
                          {queued.size ? `${queued.size} queued · last ${new Date(`${last}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}` : "Empty queue"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">How often</label>
                <select
                  value={frequency}
                  disabled={running}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="mt-2 block w-full rounded-xl border border-slate-200 py-2.5 px-3 text-xs text-slate-800 font-semibold outline-none focus:border-blue-500 transition disabled:opacity-60"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">First post on</label>
                <input
                  type="date"
                  value={startDate}
                  disabled={running}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-2 block w-full rounded-xl border border-slate-200 py-2 px-3 text-xs text-slate-800 font-semibold outline-none focus:border-blue-500 transition disabled:opacity-60"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={fillGaps}
                disabled={running || !slot}
                onChange={(e) => {
                  setFillGaps(e.target.checked);
                  if (slot) pickSlot(slot, e.target.checked);
                }}
                className="mt-0.5 accent-indigo-600"
              />
              <span>
                <b>Fill gaps first</b>: use free days in this slot (e.g. after you deleted a post) before adding days at the end
              </span>
            </label>

            <div className="rounded-xl bg-slate-50/60 border border-slate-200 p-3.5 space-y-1.5 text-[11px] text-slate-500 leading-relaxed">
              {firstSlot && (
                <div className="flex justify-between gap-2">
                  <span>First post</span>
                  <span className="font-bold text-slate-700">{formatIst(firstSlot)}</span>
                </div>
              )}
              {lastSlot && (
                <div className="flex justify-between gap-2">
                  <span>Last post</span>
                  <span className="font-bold text-slate-700">{formatIst(lastSlot)}</span>
                </div>
              )}
              {!firstSlot && <span>Read your blogs to see their go-live dates.</span>}
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Each slot is its own queue: the start date defaults to the day after that slot&apos;s last post, so Morning and Evening posts can go out on the same day.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Images</h3>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Posts are scheduled without images ({imagesToMake} {imagesToMake === 1 ? "image" : "images"} needed). Afterwards, Image Studio lists every missing image of every post on one screen, soonest post first: copy the prompt, make the image in Gemini or ChatGPT, paste or drop it in, then save them all at once.
            </p>
            <Link
              to="/images"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 transition"
            >
              <Images className="h-3.5 w-3.5" />
              Open Image Studio
            </Link>
          </div>

          <StartFreshPanel key={`fresh-${queueVersion}`} disabled={running} onChange={() => { fetchBlogs(); setQueueVersion((v) => v + 1); }} />
          <MoveQueuePanel blogs={blogs} disabled={running} onChange={() => { fetchBlogs(); setQueueVersion((v) => v + 1); }} />
        </div>
      </div>
    </div>
  );
}
