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
  History,
} from "lucide-react";
import { toast } from "sonner";
import axiosInstance from "../api/axiosInstance.js";
import useBlogStore from "../store/blogStore.js";
import StartFreshPanel from "../components/StartFreshPanel.jsx";
import {
  parseBlogSources,
  slugifyTitle,
  suggestStartDate,
  addDays,
  toIstDateString,
  istSlotToIso,
  formatIst,
  toBlogPayload,
  pendingInlineImages,
  getImageGenStatus,
  generateAiImage,
  historyApi,
  PUBLISH_HOUR_IST,
} from "../utils/bulkImport.js";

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
  partial: "Scheduled, images missing",
  failed: "Failed",
};

export default function BulkImport() {
  const { blogs, fetchBlogs } = useBlogStore();
  const navigate = useNavigate();
  const [rawText, setRawText] = useState("");
  const [items, setItems] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [generateImages, setGenerateImages] = useState(true);
  const [aiAvailable, setAiAvailable] = useState(null);
  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    // Default start = the day after the last post already in the schedule queue
    fetchBlogs().then(() => setStartDate((current) => current || suggestStartDate(useBlogStore.getState().blogs)));
    getImageGenStatus().then((ok) => {
      setAiAvailable(ok);
      if (!ok) setGenerateImages(false);
    });
  }, [fetchBlogs]);

  const existingSlugs = useMemo(() => new Set(blogs.map((b) => b.slug)), [blogs]);

  // Schedule slots: one per day at 10:00 AM IST, in file order, never on a day that already
  // has a scheduled post (existing queue, or a blog from this import that's already saved/planned).
  const schedule = useMemo(() => {
    const map = {};
    const used = new Set(
      blogs.filter((b) => !b.isPublished && b.scheduledAt).map((b) => toIstDateString(new Date(b.scheduledAt)))
    );
    items.forEach((item) => {
      const fixed = item.scheduledAt || item.plannedAt;
      if (fixed) {
        map[item.key] = fixed;
        used.add(toIstDateString(new Date(fixed)));
      }
    });
    if (!startDate) return map;
    let day = startDate;
    items.forEach((item) => {
      if (map[item.key] || !["ready", "failed"].includes(item.status)) return;
      while (used.has(day)) day = addDays(day, 1);
      map[item.key] = istSlotToIso(day);
      used.add(day);
      day = addDays(day, 1);
    });
    return map;
  }, [items, startDate, blogs]);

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
        imageCount: (parsed.coverImagePrompt ? 1 : 0) + pendingInlineImages(parsed.content).length,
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

  // Every AI image a blog needs: its cover and each in-article figure that has a prompt.
  // `figure` is the 1-based position among all image blocks, matching how the server numbers them.
  const imageJobsFor = (parsed) => {
    const jobs = [];
    if (parsed.coverImagePrompt && !parsed.coverImage) {
      jobs.push({ kind: "cover", blockIndex: null, figure: null, prompt: parsed.coverImagePrompt, status: "pending", url: "", error: "" });
    }
    let figure = 0;
    parsed.content.forEach((block, idx) => {
      if (block.type !== "image") return;
      figure++;
      if (block.imagePrompt && !block.src) {
        jobs.push({ kind: "inline", blockIndex: idx, figure, prompt: block.imagePrompt, status: "pending", url: "", error: "" });
      }
    });
    return jobs;
  };

  // Generates one blog's images. Returns { coverImage, content, jobs, quotaHit }; each job ends
  // as done / failed (with the reason) / pending (not attempted), which is what history records.
  const generateImagesFor = async (item, onProgress) => {
    const { parsed, slug } = item;
    let coverImage = parsed.coverImage || "";
    const content = parsed.content.map((b) => ({ ...b }));
    const jobs = imageJobsFor(parsed);

    for (let j = 0; j < jobs.length; j++) {
      if (stopRef.current) break;
      const job = jobs[j];
      onProgress(`Image ${j + 1}/${jobs.length} (${job.kind === "cover" ? "cover" : `figure ${job.figure}`})…`);
      try {
        const url = await generateAiImage({
          prompt: job.prompt,
          name: job.kind === "cover" ? `${slug}-cover` : `${slug}-figure-${job.figure}`,
          kind: job.kind,
        });
        job.status = "done";
        job.url = url;
        if (job.kind === "cover") coverImage = url;
        else content[job.blockIndex] = { ...content[job.blockIndex], src: url };
      } catch (err) {
        job.status = "failed";
        job.error = err.message || "Image generation failed";
        if (err.quota) return { coverImage, content, jobs, quotaHit: err.message };
      }
    }
    return { coverImage, content, jobs, quotaHit: null };
  };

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
    let useImages = generateImages && aiAvailable;
    let created = 0;

    // History record for this run; the import still works if it can't be created
    let taskId = null;
    try {
      const label = `${queue.length} blog${queue.length === 1 ? "" : "s"} · ${formatIst(new Date().toISOString())}`;
      taskId = (await historyApi.create(label))?._id || null;
    } catch {
      toast.warning("Couldn't start import history; blogs will still be scheduled.");
    }
    const record = (entry) => {
      if (taskId) historyApi.addItem(taskId, entry).catch(() => {});
    };

    for (const item of queue) {
      if (stopRef.current) break;
      const scheduledAt = slots[item.key];
      updateItem(item.key, { status: "working", message: "Starting…" });

      let images = { coverImage: undefined, content: undefined, jobs: imageJobsFor(item.parsed), quotaHit: null };
      if (useImages && images.jobs.length > 0) {
        images = await generateImagesFor(item, (message) => updateItem(item.key, { message }));
        if (images.quotaHit) {
          useImages = false;
          toast.warning(`${images.quotaHit} Remaining blogs will be scheduled without images.`);
        }
      }
      const missing = images.jobs.filter((j) => j.status !== "done");
      const historyImages = images.jobs.map(({ kind, blockIndex, figure, prompt, status, url, error }) => ({
        kind, blockIndex, figure, prompt, status, url, error,
      }));

      updateItem(item.key, { message: "Saving & scheduling…" });
      try {
        const { data } = await axiosInstance.post(
          "/blogs/admin/post",
          toBlogPayload(item.parsed, scheduledAt, { coverImage: images.coverImage, content: images.content })
        );
        created++;
        const firstError = missing.find((j) => j.error)?.error;
        updateItem(item.key, {
          status: missing.length ? "partial" : "done",
          scheduledAt: data.blog?.scheduledAt || scheduledAt,
          blogId: data.blog?._id,
          message: missing.length
            ? `${missing.length} image${missing.length === 1 ? "" : "s"} missing${firstError ? `: ${firstError}` : ""}. Retry from Import History.`
            : "",
        });
        record({
          blog: data.blog?._id,
          title: item.parsed.title,
          slug: data.blog?.slug || item.slug,
          scheduledAt: data.blog?.scheduledAt || scheduledAt,
          saveStatus: "saved",
          images: historyImages,
        });
      } catch (err) {
        const message = err.response?.data?.message || err.message || "Could not save this blog";
        updateItem(item.key, { status: "failed", plannedAt: null, message });
        record({ title: item.parsed.title, slug: item.slug, scheduledAt, saveStatus: "failed", saveError: message, images: historyImages });
      }
    }

    // Blogs skipped by "Stop" go back to Ready and get a fresh slot next time
    setItems((prev) => prev.map((i) => (i.status === "working" || (i.status === "ready" && i.plannedAt) ? { ...i, status: "ready", plannedAt: null, message: "" } : i)));
    setRunning(false);
    fetchBlogs();
    toast.success(
      stopRef.current ? `Stopped. ${created} blog(s) scheduled.` : `Done! ${created} blog(s) scheduled.`,
      taskId ? { action: { label: "View history", onClick: () => navigate("/blogs/imports") } } : undefined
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
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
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
                1 per day · {PUBLISH_HOUR_IST}:00 AM IST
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
            to="/blogs/imports"
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs active:scale-[0.98] transition cursor-pointer"
          >
            <History className="h-3.5 w-3.5 text-indigo-600" />
            <span>Import History</span>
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
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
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
            <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-6 text-center sm:text-left">
              <div className="flex items-center justify-center sm:justify-start gap-2 text-sm font-bold text-blue-900">
                <Sparkles className="h-4 w-4 text-blue-600" />
                <span>How bulk import works</span>
              </div>
              <p className="mt-1 text-xs text-blue-700/80 leading-relaxed">
                Paste or upload your blogs and click <strong>Read Blogs</strong>. Check the queue, then click <strong>Import &amp; Schedule</strong>.
                Each blog is saved as a scheduled post, one per day at {PUBLISH_HOUR_IST}:00 AM IST, with its cover and in-article images generated by AI.
                Blogs whose slug already exists are skipped, so re-importing a file never creates duplicates.
              </p>
            </div>
          )}
        </div>

        {/* Right sidebar: schedule + AI images */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Schedule</h3>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <CalendarClock className="h-3 w-3" /> Daily
              </span>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400">First post goes live on</label>
              <input
                type="date"
                value={startDate}
                disabled={running}
                onChange={(e) => setStartDate(e.target.value)}
                className="mt-2 block w-full rounded-xl border border-slate-200 py-2.5 px-4 text-sm text-slate-800 font-semibold outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition disabled:opacity-60"
              />
            </div>
            <div className="rounded-xl bg-slate-50/60 border border-slate-200 p-3.5 space-y-1.5 text-[11px] text-slate-500 leading-relaxed">
              <div className="flex justify-between gap-2">
                <span>Publish time</span>
                <span className="font-bold text-slate-700">{PUBLISH_HOUR_IST}:00 AM IST, 1 per day</span>
              </div>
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
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Defaults to the day after your last scheduled post. Days that already have a scheduled post are skipped.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">AI Images</h3>
            <div className={`p-3.5 rounded-xl border transition ${generateImages ? "bg-indigo-50/70 border-indigo-200" : "bg-slate-50/60 border-slate-200"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Sparkles className={`h-4 w-4 ${generateImages ? "text-indigo-600" : "text-slate-400"}`} />
                    Generate images with AI
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {aiAvailable === null
                      ? "Checking server setup…"
                      : aiAvailable
                      ? `Free Cloudflare AI makes the cover and in-article images from each blog's prompts (${imagesToMake} ${imagesToMake === 1 ? "image" : "images"}).`
                      : "Not set up yet. Blogs will be scheduled without images."}
                  </p>
                </div>
                <label className={`relative inline-flex items-center shrink-0 mt-0.5 ${aiAvailable && !running ? "cursor-pointer" : "cursor-not-allowed opacity-60"}`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={generateImages}
                    disabled={running || !aiAvailable}
                    onChange={(e) => setGenerateImages(e.target.checked)}
                  />
                  <div className={`block h-5 w-9 rounded-full transition-colors duration-200 ${generateImages ? "bg-indigo-600" : "bg-slate-300"}`}></div>
                  <div className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-200 ${generateImages ? "translate-x-4" : "translate-x-0"}`}></div>
                </label>
              </div>
            </div>
            {aiAvailable === false ? (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-[11px] text-amber-800 leading-relaxed">
                Add <code className="font-mono font-bold">CLOUDFLARE_ACCOUNT_ID</code> and <code className="font-mono font-bold">CLOUDFLARE_API_TOKEN</code> to the API <code className="font-mono font-bold">.env</code>, then restart the API.
              </div>
            ) : (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Free quota resets daily at 5:30 AM IST. If it runs out mid-import, the rest are scheduled without images: open them later and click <strong>Generate with AI</strong>.
              </p>
            )}
          </div>

          <StartFreshPanel disabled={running} onChange={() => fetchBlogs()} />
        </div>
      </div>
    </div>
  );
}
