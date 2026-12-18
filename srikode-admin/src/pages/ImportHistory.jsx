import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  History,
  RefreshCw,
  ScanSearch,
  Upload,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  CalendarClock,
  Square,
  Sparkles,
  AlertTriangle,
  Image as ImageIcon,
  Wand2,
} from "lucide-react";
import { toast } from "sonner";
import { historyApi, formatIst, uploadImageFile, matchImageFiles, expectedImageName } from "../utils/bulkImport.js";

const IMAGE_STYLES = {
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  failed: "bg-rose-50 text-rose-700 border-rose-200",
  pending: "bg-slate-50 text-slate-500 border-slate-200",
  retrying: "bg-blue-50 text-blue-700 border-blue-200",
  redo: "bg-violet-50 text-violet-700 border-violet-200",
};

const imageLabel = (img) => (img.kind === "cover" ? "Cover" : `Figure ${img.figure || (img.blockIndex ?? 0) + 1}`);
const needsWork = (img) => img.status !== "done";

export default function ImportHistory() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [retrying, setRetrying] = useState(null); // imageId currently being generated
  const [busyScope, setBusyScope] = useState(null); // "all" | taskId | itemId while a retry batch runs
  const stopRef = useRef(false);

  const load = useCallback(async () => {
    try {
      setTasks(await historyApi.list());
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load import history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    historyApi
      .list()
      .then((list) => alive && setTasks(list))
      .catch((err) => toast.error(err.response?.data?.message || "Failed to load import history."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const replaceItem = (taskId, item) =>
    setTasks((prev) =>
      prev.map((t) => (t._id === taskId ? { ...t, items: t.items.map((i) => (i._id === item._id ? item : i)) } : t))
    );

  // Retries images one at a time (each request generates one image) and updates the list live
  const runRetries = async (jobs, scope) => {
    if (!jobs.length) {
      toast.info("No missing images here.");
      return;
    }
    stopRef.current = false;
    setBusyScope(scope);
    let fixed = 0;
    let failed = 0;

    for (const job of jobs) {
      if (stopRef.current) break;
      setRetrying(job.imageId);
      try {
        const item = await historyApi.retryImage(job.taskId, job.itemId, job.imageId);
        replaceItem(job.taskId, item);
        fixed++;
      } catch (err) {
        if (err.item) replaceItem(job.taskId, err.item);
        failed++;
        if (err.quota) {
          toast.warning(err.message);
          break;
        }
      }
    }

    setRetrying(null);
    setBusyScope(null);
    if (fixed && !failed) toast.success(`${fixed} image${fixed === 1 ? "" : "s"} generated and attached.`);
    else if (fixed || failed) toast.info(`${fixed} generated, ${failed} still failing.`);
  };

  // Retry order: the post going live soonest first, so the limited daily quota covers what's next
  const byGoLive = (a, b) => new Date(a.goLive || 8.64e15) - new Date(b.goLive || 8.64e15);
  const jobsForItem = (task, item) =>
    item.blog
      ? item.images.filter(needsWork).map((img) => ({ taskId: task._id, itemId: item._id, imageId: img._id, goLive: item.scheduledAt }))
      : [];
  const jobsForTask = (task) => task.items.flatMap((item) => jobsForItem(task, item)).sort(byGoLive);
  const allJobs = tasks.flatMap((t) => t.items.flatMap((item) => jobsForItem(t, item))).sort(byGoLive);

  // ── Your own images ───────────────────────────────────────────────────────
  const bulkFileRef = useRef(null);
  const itemFileRef = useRef(null);
  const [uploadTarget, setUploadTarget] = useState(null); // { task, item } for per-blog upload
  const [uploading, setUploading] = useState(false);

  const attachFiles = async (pairs) => {
    setUploading(true);
    let ok = 0;
    for (const { file, taskId, itemId, image } of pairs) {
      setRetrying(image._id);
      try {
        const url = await uploadImageFile(file);
        replaceItem(taskId, await historyApi.attach(taskId, itemId, image._id, url));
        ok++;
      } catch (err) {
        if (err.item) replaceItem(taskId, err.item);
        toast.error(err.message);
      }
    }
    setRetrying(null);
    setUploading(false);
    if (ok) toast.success(`${ok} image${ok === 1 ? "" : "s"} uploaded and attached.`);
  };

  // Bulk: files named "<slug>-cover.png" / "<slug>-figure-1.png" attach to the matching blog automatically
  const handleBulkFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    const { matches, unmatched } = matchImageFiles(tasks, files);
    if (unmatched.length) {
      toast.warning(`No matching blog for: ${unmatched.map((f) => f.name).join(", ")}. Name files like <slug>-cover.png or <slug>-figure-1.png.`, { duration: 10000 });
    }
    if (matches.length) await attachFiles(matches);
  };

  // Per blog: matching names go to their image; any others fill this blog's missing images in order (cover first)
  const handleItemFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !uploadTarget) return;
    const { task, item } = uploadTarget;
    const { matches, unmatched } = matchImageFiles([{ ...task, items: [item] }], files);
    const used = new Set(matches.map((m) => m.image._id));
    const open = item.images.filter((img) => needsWork(img) && !used.has(img._id));
    const extra = unmatched.slice(0, open.length).map((file, i) => ({ file, taskId: task._id, itemId: item._id, image: open[i] }));
    if (unmatched.length > open.length) toast.info(`${unmatched.length - open.length} extra file(s) ignored: this blog has no more missing images.`);
    setUploadTarget(null);
    await attachFiles([...matches, ...extra]);
  };

  // Queue finished images to be regenerated with the current (better) AI model
  const handleRedo = async (task, item = null) => {
    const scope = item ? `${item.images.length} image(s) of this blog` : `every image in "${task.label}"`;
    if (!window.confirm(`Regenerate ${scope} with the new AI model? Current images stay until each new one is ready, then the old ones are deleted from ImageKit.`)) return;
    try {
      const { queued, task: updated } = await historyApi.redo(task._id, { itemId: item?._id });
      setTasks((prev) => prev.map((t) => (t._id === updated._id ? updated : t)));
      toast.success(`${queued} image(s) queued. They regenerate automatically each day, earliest go-live first, or click Retry to start now.`, { duration: 8000 });
    } catch (err) {
      toast.error(err.response?.data?.message || "Couldn't queue the redo.");
    }
  };


  const handleScan = async () => {
    setScanning(true);
    try {
      const result = await historyApi.scan();
      if (result.task) {
        toast.success(result.message);
        await load();
      } else {
        toast.info(result.message);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Scan failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleRemoveTask = async (task) => {
    if (!window.confirm(`Remove "${task.label}" from history? Your blogs are not changed.`)) return;
    await historyApi.removeTask(task._id);
    setTasks((prev) => prev.filter((t) => t._id !== task._id));
  };

  const handleRemoveItem = async (task, item) => {
    await historyApi.removeItem(task._id, item._id);
    setTasks((prev) =>
      prev
        .map((t) => (t._id === task._id ? { ...t, items: t.items.filter((i) => i._id !== item._id) } : t))
        .filter((t) => t.items.length > 0)
    );
  };

  const busy = busyScope !== null || uploading;
  const totalBlogs = tasks.reduce((n, t) => n + t.items.length, 0);
  const blogsNeedingImages = tasks.reduce((n, t) => n + t.items.filter((i) => i.images.some(needsWork)).length, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-16">
      {/* Sticky Top Header Banner (matches the article editor) */}
      <div className="sticky top-0 z-20 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white/95 backdrop-blur-md border border-slate-200/90 p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <Link
            to="/blogs/bulk"
            className="rounded-xl border border-slate-200 hover:bg-slate-100 p-2.5 text-slate-650 transition cursor-pointer shadow-2xs"
            title="Back to Bulk Import"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-none">Import History</h2>
              {allJobs.length > 0 ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  <AlertTriangle className="h-3 w-3" />
                  {allJobs.length} image{allJobs.length === 1 ? "" : "s"} missing
                </span>
              ) : (
                !loading && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="h-3 w-3" /> All images in place
                  </span>
                )
              )}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-1">
              <span>{tasks.length} {tasks.length === 1 ? "run" : "runs"}</span>
              <span>•</span>
              <span>{totalBlogs} scheduled {totalBlogs === 1 ? "blog" : "blogs"}</span>
              <span>•</span>
              <span>{blogsNeedingImages} need images</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleScan}
            disabled={scanning || busy}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
            title="Find scheduled blogs with missing images that aren't tracked yet"
          >
            {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <ScanSearch className="h-3.5 w-3.5 text-blue-600" />}
            <span>Scan for missing images</span>
          </button>
          <input
            ref={bulkFileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleBulkFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={itemFileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleItemFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => bulkFileRef.current?.click()}
            disabled={busy || !tasks.length}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
            title="Upload images you made (e.g. in ChatGPT) named <slug>-cover.png or <slug>-figure-1.png; they attach to the matching blogs"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <Upload className="h-3.5 w-3.5 text-blue-600" />}
            <span>Upload your images</span>
          </button>
          {busyScope !== null ? (
            <button
              type="button"
              onClick={() => (stopRef.current = true)}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md shadow-rose-600/20 active:scale-[0.98] transition cursor-pointer"
            >
              <Square className="h-4 w-4" />
              <span>Stop after current image</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => runRetries(allJobs, "all")}
              disabled={!allJobs.length}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Retry all missing ({allJobs.length})</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2 bg-blue-50/70 border border-blue-100 p-3.5 rounded-2xl text-xs text-blue-800">
        <History className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
        <span>
          Every bulk import is recorded here with each blog&apos;s image status. Missing images fill in automatically every day after the free quota resets (5:30 AM IST), <strong>earliest go-live first</strong>. Prefer ChatGPT images? Click <strong>Upload your images</strong> with files named like <code className="font-mono font-bold">&lt;slug&gt;-cover.png</code> or <code className="font-mono font-bold">&lt;slug&gt;-figure-1.png</code>, or use <strong>Upload</strong> on a blog. A blog leaves this list once it goes live.
        </span>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-12 text-sm text-slate-500 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading history…
        </div>
      ) : tasks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-blue-200 bg-blue-50/50 p-8 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-bold text-blue-900">
            <Sparkles className="h-4 w-4 text-blue-600" />
            <span>Nothing to follow up</span>
          </div>
          <p className="mt-1 text-xs text-blue-700/80">
            No scheduled bulk-imported blogs are waiting. Run a <Link to="/blogs/bulk" className="font-bold underline">bulk import</Link>, or scan for scheduled blogs with missing images.
          </p>
        </div>
      ) : (
        tasks.map((task) => {
          const taskJobs = jobsForTask(task);
          const createdIso = task.createdAt;
          return (
            <div key={task._id} className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-slate-800">{task.label}</h3>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${task.source === "scan" ? "bg-violet-50 text-violet-700 border-violet-200" : "bg-blue-50 text-blue-700 border-blue-200"}`}>
                      {task.source === "scan" ? "Scan" : "Bulk import"}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Started {formatIst(createdIso)} · {task.items.length} {task.items.length === 1 ? "blog" : "blogs"} waiting to go live
                    {taskJobs.length > 0 && ` · ${taskJobs.length} image${taskJobs.length === 1 ? "" : "s"} missing`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => runRetries(taskJobs, task._id)}
                    disabled={busy || !taskJobs.length}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {busyScope === task._id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                    Retry missing ({taskJobs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRedo(task)}
                    disabled={busy || !task.items.some((i) => i.blog && i.images.some((img) => img.status === "done"))}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-violet-50 border border-violet-200 text-violet-700 hover:bg-violet-100 font-bold text-[11px] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    title="Regenerate this run's finished images with the current AI model"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Redo with new AI
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveTask(task)}
                    disabled={busy}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition cursor-pointer disabled:opacity-50"
                    title="Remove this run from history (blogs are not changed)"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-5 py-3">Article</th>
                      <th className="px-3 py-3">Goes Live (IST)</th>
                      <th className="px-3 py-3">Images</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {task.items.map((item) => {
                      const itemJobs = jobsForItem(task, item);
                      const errors = [...new Set(item.images.filter((i) => i.status === "failed" && i.error).map((i) => i.error))];
                      return (
                        <tr key={item._id} className="align-top hover:bg-slate-50/50 transition">
                          <td className="px-5 py-3.5">
                            <div className="font-bold text-slate-800 leading-snug">{item.title}</div>
                            {item.slug && <div className="mt-0.5 font-mono text-[10px] text-slate-400">{item.slug}</div>}
                            {item.saveStatus === "failed" ? (
                              <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                                <XCircle className="h-3 w-3" /> Not saved: {item.saveError || "unknown error"}
                              </div>
                            ) : (
                              errors.length > 0 && (
                                <div className="mt-1 max-w-md text-[11px] text-rose-600">{errors.join(" · ")}</div>
                              )
                            )}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3.5 text-xs font-semibold text-slate-600">
                            {item.scheduledAt ? (
                              <span className="inline-flex items-center gap-1">
                                <CalendarClock className="h-3.5 w-3.5 text-indigo-500" /> {formatIst(item.scheduledAt)}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3.5">
                            {item.images.length === 0 ? (
                              <span className="text-[11px] text-slate-400">No image prompts</span>
                            ) : (
                              <div className="flex flex-wrap gap-1.5">
                                {item.images.map((img) => {
                                  const state = retrying === img._id ? "retrying" : img.redo && img.status === "pending" ? "redo" : img.status;
                                  return (
                                    <span
                                      key={img._id}
                                      title={[img.error || (img.status === "pending" ? "Not generated yet" : img.url || ""), item.slug && `Upload as: ${expectedImageName(item.slug, img)}.png`].filter(Boolean).join("\n")}
                                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${IMAGE_STYLES[state]}`}
                                    >
                                      {state === "retrying" && <Loader2 className="h-3 w-3 animate-spin" />}
                                      {state === "done" && <CheckCircle2 className="h-3 w-3" />}
                                      {state === "failed" && <XCircle className="h-3 w-3" />}
                                      {state === "pending" && <Clock className="h-3 w-3" />}
                                      {state === "redo" && <RefreshCw className="h-3 w-3" />}
                                      {imageLabel(img)}
                                      {img.attempts > 1 && state !== "retrying" && <span className="font-medium opacity-70">×{img.attempts}</span>}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {itemJobs.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => runRetries(itemJobs, item._id)}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-[11px] font-bold text-white transition cursor-pointer disabled:opacity-50"
                                >
                                  {busyScope === item._id ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImageIcon className="h-3 w-3" />}
                                  Retry {itemJobs.length}
                                </button>
                              )}
                              {item.blog && item.images.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUploadTarget({ task, item });
                                    itemFileRef.current?.click();
                                  }}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-slate-700 transition cursor-pointer disabled:opacity-50"
                                  title="Upload your own image(s) for this blog: missing images are filled in order (cover first), or name files <slug>-cover / <slug>-figure-1 to target one"
                                >
                                  <Upload className="h-3 w-3 text-blue-600" /> Upload
                                </button>
                              )}
                              {item.blog && item.images.some((img) => img.status === "done") && (
                                <button
                                  type="button"
                                  onClick={() => handleRedo(task, item)}
                                  disabled={busy}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-[11px] font-bold text-violet-700 transition cursor-pointer disabled:opacity-50"
                                  title="Regenerate this blog's images with the current AI model"
                                >
                                  <Wand2 className="h-3 w-3" /> Redo
                                </button>
                              )}
                              {item.blog ? (
                                <Link
                                  to={`/blogs/edit/${item.blog}`}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-blue-600 transition"
                                >
                                  Open
                                </Link>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(task, item)}
                                  disabled={busy}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-[11px] font-bold text-rose-600 transition cursor-pointer disabled:opacity-50"
                                  title="Remove this entry (re-import the blog from Bulk Import)"
                                >
                                  Dismiss
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
