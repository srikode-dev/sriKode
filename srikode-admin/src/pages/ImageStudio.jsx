import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Images,
  Copy,
  Upload,
  Save,
  Loader2,
  CheckCircle2,
  XCircle,
  ImagePlus,
  Clipboard,
  ExternalLink,
  RefreshCw,
  X,
  CalendarClock,
  Search,
  FolderUp,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { toast } from "sonner";
import { imageStudioApi, uploadImageFile, expectedImageName, matchImageFiles, formatIst } from "../utils/bulkImport.js";

const PAGE_SIZE = 10; // posts per page
const keyOf = (post, slot) => `${post.blogId}:${slot.slot}`;
const labelOf = (slot) => (slot.kind === "cover" ? "Cover" : `Figure ${slot.figure}`);
// Small previews load much faster than full images (ImageKit resizes on the fly)
const thumb = (url) => (url && url.includes("ik.imagekit.io") ? `${url}${url.includes("?") ? "&" : "?"}tr=w-520` : url);

const STATUS_CHIP = {
  scheduled: "bg-indigo-50 text-indigo-700 border-indigo-200",
  paused: "bg-amber-50 text-amber-700 border-amber-200",
  draft: "bg-slate-100 text-slate-600 border-slate-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-200"
};

const isImageFile = (file) => file && /^image\//.test(file.type);

export default function ImageStudio() {
  const [show, setShow] = useState("missing");
  const [data, setData] = useState(null);
  const [reload, setReload] = useState(0);
  const [query, setQuery] = useState("");
  // key -> { file, preview, state: "staged" | "uploading" | "saved" | "error", error, url }
  const [staged, setStaged] = useState({});
  const [selected, setSelected] = useState(null);
  const [dragKey, setDragKey] = useState(null);
  const [saving, setSaving] = useState(null); // { done, total }
  const bulkInputRef = useRef(null);
  const fileInputRef = useRef(null);
  const pickForKey = useRef(null);
  const listTopRef = useRef(null);
  const [page, setPage] = useState(1);
  // Back to page 1 whenever the search or the Missing/All switch changes
  const listKey = `${show}|${query.trim().toLowerCase()}`;
  const [lastListKey, setLastListKey] = useState(listKey);
  if (lastListKey !== listKey) {
    setLastListKey(listKey);
    setPage(1);
  }

  useEffect(() => {
    let alive = true;
    imageStudioApi
      .list(show)
      .then((d) => alive && setData(d))
      .catch((err) => alive && toast.error(err.message));
    return () => {
      alive = false;
    };
  }, [show, reload]);

  const posts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data?.posts || [];
    return q ? list.filter((p) => p.title.toLowerCase().includes(q) || p.slug.includes(q)) : list;
  }, [data, query]);

  // Flat order of cards, used to jump to the next empty one after an image is added
  const order = useMemo(() => posts.flatMap((p) => p.slots.map((s) => ({ key: keyOf(p, s), post: p, slot: s }))), [posts]);
  const byKey = useMemo(() => Object.fromEntries(order.map((o) => [o.key, o])), [order]);

  // Pages of PAGE_SIZE posts (search and "Add files by name" still look at every post)
  const pageCount = Math.max(1, Math.ceil(posts.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pagePosts = posts.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const pageOfPost = useMemo(() => Object.fromEntries(posts.map((p, i) => [p.blogId, Math.floor(i / PAGE_SIZE) + 1])), [posts]);
  const goToPage = (n) => {
    setPage(Math.min(Math.max(1, n), pageCount));
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const unsaved = Object.entries(staged).filter(([, v]) => v.state === "staged" || v.state === "error");
  const unsavedCount = unsaved.length;

  // Warn before leaving with images that aren't saved yet
  useEffect(() => {
    if (!unsavedCount) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsavedCount]);

  const stage = useCallback(
    (key, file, { advance = true } = {}) => {
      if (!isImageFile(file)) {
        toast.error("That isn't an image.");
        return;
      }
      setStaged((prev) => {
        if (prev[key]?.preview) URL.revokeObjectURL(prev[key].preview);
        return { ...prev, [key]: { file, preview: URL.createObjectURL(file), state: "staged" } };
      });
      if (advance) {
        const idx = order.findIndex((o) => o.key === key);
        const next = order.slice(idx + 1).find((o) => !o.slot.url && !staged[o.key]);
        setSelected(next ? next.key : key);
        if (next) {
          // The next empty card may be on the next page: turn the page first, then scroll to it
          const nextPage = pageOfPost[next.post.blogId];
          if (nextPage && nextPage !== page) setPage(nextPage);
          setTimeout(() => document.getElementById(`slot-${next.key}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), nextPage !== page ? 80 : 0);
        }
      }
    },
    [order, staged, pageOfPost, page]
  );

  const unstage = (key) =>
    setStaged((prev) => {
      if (prev[key]?.preview) URL.revokeObjectURL(prev[key].preview);
      const next = { ...prev };
      delete next[key];
      return next;
    });

  // Ctrl+V anywhere pastes into the selected card (copy the image in Gemini/ChatGPT first)
  useEffect(() => {
    const onPaste = (e) => {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      const file = [...(e.clipboardData?.files || [])].find(isImageFile);
      if (!file) return;
      e.preventDefault();
      if (!selected || !byKey[selected]) {
        toast.message("Click the card you want this image in, then paste again.");
        return;
      }
      const { post, slot } = byKey[selected];
      stage(selected, file);
      toast.success(`Added to ${labelOf(slot)} of "${post.title.slice(0, 40)}"`);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [selected, byKey, stage]);

  const copyPrompt = async (slot) => {
    if (!slot.prompt) return toast.error("This image has no prompt.");
    await navigator.clipboard.writeText(slot.prompt);
    toast.success(`${labelOf(slot)} prompt copied`);
  };

  // Files named "<slug>-cover" / "<slug>-figure-2" land in the right cards
  const handleBulkFiles = (fileList) => {
    const files = [...(fileList || [])].filter(isImageFile);
    if (!files.length) return;
    const { matches, unmatched } = matchImageFiles(posts, files);
    matches.forEach(({ file, post, slot }) => stage(keyOf(post, slot), file, { advance: false }));
    if (matches.length) toast.success(`${matches.length} image(s) placed. Check them, then Save all.`);
    if (unmatched.length) {
      toast.warning(`${unmatched.length} file(s) didn't match a post: ${unmatched.slice(0, 3).map((f) => f.name).join(", ")}${unmatched.length > 3 ? "…" : ""}`, {
        description: "Name files <slug>-cover or <slug>-figure-2, or drop them on a card."
      });
    }
  };

  const saveAll = async () => {
    const jobs = unsaved.map(([key, v]) => ({ key, ...v, ...byKey[key] })).filter((j) => j.post);
    if (!jobs.length) return;
    setSaving({ done: 0, total: jobs.length });
    const uploaded = [];
    const queue = [...jobs];
    let done = 0;

    // Upload a few at a time; each file is named after its post so it's easy to find in ImageKit
    const worker = async () => {
      while (queue.length) {
        const job = queue.shift();
        setStaged((prev) => ({ ...prev, [job.key]: { ...prev[job.key], state: "uploading", error: "" } }));
        try {
          const ext = (job.file.name.match(/\.\w+$/) || [".png"])[0];
          const named = new File([job.file], `${expectedImageName(job.post.slug, job.slot)}${ext}`, { type: job.file.type });
          const url = await uploadImageFile(named);
          uploaded.push({ key: job.key, blogId: job.post.blogId, slot: job.slot.slot, prompt: job.slot.kind === "inline" ? job.slot.prompt : undefined, url });
        } catch (err) {
          setStaged((prev) => ({ ...prev, [job.key]: { ...prev[job.key], state: "error", error: err.message } }));
        }
        done += 1;
        setSaving({ done, total: jobs.length });
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, jobs.length) }, worker));

    let saved = 0;
    for (let i = 0; i < uploaded.length; i += 100) {
      const chunk = uploaded.slice(i, i + 100);
      try {
        const res = await imageStudioApi.save(chunk.map(({ blogId, slot, prompt, url }) => ({ blogId, slot, prompt, url })));
        res.results.forEach((r) => {
          const item = chunk.find((c) => c.blogId === r.blogId && c.slot === r.slot);
          if (!item) return;
          if (r.ok) saved += 1;
          setStaged((prev) => ({
            ...prev,
            [item.key]: { ...prev[item.key], state: r.ok ? "saved" : "error", error: r.ok ? "" : r.error, url: r.url }
          }));
        });
      } catch (err) {
        chunk.forEach((c) => setStaged((prev) => ({ ...prev, [c.key]: { ...prev[c.key], state: "error", error: err.message } })));
      }
    }
    setSaving(null);
    const failed = jobs.length - saved;
    if (saved) toast.success(`${saved} image${saved === 1 ? "" : "s"} saved to ${new Set(uploaded.map((u) => u.blogId)).size} post(s).`);
    if (failed) toast.error(`${failed} image${failed === 1 ? "" : "s"} couldn't be saved. They're marked in red; fix and Save all again.`);
  };

  const clearSaved = () => {
    setStaged((prev) => {
      const next = {};
      Object.entries(prev).forEach(([k, v]) => {
        if (v.state === "saved") URL.revokeObjectURL(v.preview);
        else next[k] = v;
      });
      return next;
    });
    setReload((n) => n + 1);
  };

  const savedCount = Object.values(staged).filter((v) => v.state === "saved").length;
  const totals = data?.totals || { slots: 0, missing: 0, filled: 0 };
  const filledNow = totals.filled + savedCount;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16">
      {/* Sticky header */}
      <div className="sticky top-0 z-20 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-white/95 backdrop-blur-md border border-slate-200/90 p-4 sm:p-5 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
            <Images className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-none">Image Studio</h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1.5">
              <span>
                <b className="text-slate-700">{filledNow}</b> of {totals.slots} images done
              </span>
              {totals.slots > 0 && (
                <span className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                  <span className="block h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.min(100, (filledNow / totals.slots) * 100)}%` }} />
                </span>
              )}
              {unsavedCount > 0 && <span className="font-bold text-amber-600">· {unsavedCount} unsaved</span>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1">
            {[
              ["missing", "Missing only"],
              ["all", "All with prompts"]
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setShow(value)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer ${show === value ? "bg-white text-slate-800 shadow-xs" : "text-slate-500"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            ref={bulkInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              handleBulkFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            onClick={() => bulkInputRef.current?.click()}
            disabled={!!saving}
            title="Files named <slug>-cover or <slug>-figure-2 go to the right cards"
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            <FolderUp className="h-3.5 w-3.5 text-blue-600" />
            Add files by name
          </button>
          {savedCount > 0 && !saving && (
            <button
              type="button"
              onClick={clearSaved}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs shadow-2xs transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh list
            </button>
          )}
          <button
            type="button"
            onClick={saveAll}
            disabled={!unsavedCount || !!saving}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-[0.98] transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? `Saving ${saving.done}/${saving.total}…` : `Save all${unsavedCount ? ` (${unsavedCount})` : ""}`}
          </button>
        </div>
      </div>

      {/* How to */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50/70 p-4 text-xs text-blue-900">
        <div className="flex items-start gap-2.5 leading-relaxed">
          <Clipboard className="h-4 w-4 shrink-0 mt-0.5 text-blue-600" />
          <span>
            <b>Copy</b> a prompt → make the image in Gemini or ChatGPT → copy the image → <b>click its card and press Ctrl+V</b> (or drop a file on it). The next empty card is selected
            automatically. Nothing is saved until you click <b>Save all</b>. Closest go-live date first.
          </span>
        </div>
        <div className="relative shrink-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a post…"
            className="w-full md:w-60 rounded-xl border border-blue-100 bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-blue-400"
          />
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && pickForKey.current) stage(pickForKey.current, file);
          e.target.value = "";
        }}
      />

      {!data ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
          <p className="mt-2 text-sm font-bold text-emerald-900">{query ? "No post matches your search." : show === "missing" ? "Every image is done." : "No images with prompts yet."}</p>
          {show === "missing" && !query && (
            <button type="button" onClick={() => setShow("all")} className="mt-2 text-xs font-bold text-emerald-700 hover:underline cursor-pointer">
              Show all images to replace some
            </button>
          )}
        </div>
      ) : (
        <>
        <div ref={listTopRef} className="scroll-mt-28">
          <Pager page={safePage} pageCount={pageCount} total={posts.length} onPage={goToPage} />
        </div>
        {pagePosts.map((post) => (
          <section key={post.blogId} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${STATUS_CHIP[post.status]}`}>
                    {post.status === "scheduled" && <CalendarClock className="h-3 w-3" />}
                    {post.status === "published" ? "Live" : post.status}
                  </span>
                  {post.goLiveAt && post.status !== "draft" && (
                    <span className="text-[11px] font-semibold text-slate-500">
                      {post.status === "published" ? "Went live" : "Goes live"} {formatIst(post.goLiveAt)}
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-sm font-bold text-slate-800 leading-snug">{post.title}</h3>
                <p className="text-[11px] font-mono text-slate-400">{post.slug}</p>
              </div>
              <Link
                to={`/blogs/edit/${post.blogId}`}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-blue-600 hover:bg-slate-50"
              >
                Open post <ExternalLink className="h-3 w-3" />
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {post.slots.map((slot) => {
                const key = keyOf(post, slot);
                const st = staged[key];
                const isSel = selected === key;
                const preview = st?.preview || thumb(slot.url);
                return (
                  <div
                    key={key}
                    id={`slot-${key}`}
                    tabIndex={0}
                    onClick={() => setSelected(key)}
                    onFocus={() => setSelected(key)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragKey(key);
                    }}
                    onDragLeave={() => setDragKey((k) => (k === key ? null : k))}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragKey(null);
                      const file = [...(e.dataTransfer?.files || [])].find(isImageFile);
                      if (file) stage(key, file);
                    }}
                    className={`group flex flex-col rounded-2xl border bg-white outline-none transition ${
                      dragKey === key
                        ? "border-blue-500 ring-4 ring-blue-500/15"
                        : isSel
                        ? "border-indigo-500 ring-4 ring-indigo-500/15"
                        : st?.state === "error"
                        ? "border-rose-300"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 pt-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {labelOf(slot)}
                        <span className="ml-1.5 font-mono normal-case tracking-normal text-slate-300">{slot.kind === "cover" ? "1200×630" : "1200×800"}</span>
                      </span>
                      {st?.state === "staged" && <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-700">Unsaved</span>}
                      {st?.state === "uploading" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          <Loader2 className="h-3 w-3 animate-spin" /> Saving
                        </span>
                      )}
                      {st?.state === "saved" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Saved
                        </span>
                      )}
                      {st?.state === "error" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          <XCircle className="h-3 w-3" /> Failed
                        </span>
                      )}
                      {!st && !slot.url && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">Missing</span>}
                    </div>

                    <div className="p-3">
                      <div
                        className={`relative flex items-center justify-center overflow-hidden rounded-xl border ${
                          slot.kind === "cover" ? "aspect-[1200/630]" : "aspect-[3/2]"
                        } ${preview ? "border-slate-100 bg-slate-50" : "border-dashed border-slate-300 bg-slate-50/60"}`}
                      >
                        {preview ? (
                          <img src={preview} alt={slot.alt || labelOf(slot)} loading="lazy" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-center text-[11px] text-slate-400">
                            <ImagePlus className="h-6 w-6" />
                            {isSel ? <b className="text-indigo-600">Press Ctrl+V to paste</b> : "Click, then paste · or drop a file"}
                          </div>
                        )}
                        {st && st.state !== "uploading" && st.state !== "saved" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              unstage(key);
                            }}
                            className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-slate-600 shadow hover:text-rose-600 cursor-pointer"
                            title="Remove this unsaved image"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {st?.error && <p className="mt-1.5 text-[11px] text-rose-600 break-words">{st.error}</p>}
                    </div>

                    <div className="mt-auto space-y-2 px-3 pb-3">
                      {slot.prompt ? (
                        <p className="line-clamp-4 rounded-lg bg-slate-50 p-2 font-mono text-[10.5px] leading-relaxed text-slate-600" title={slot.prompt}>
                          {slot.prompt}
                        </p>
                      ) : (
                        <p className="rounded-lg bg-slate-50 p-2 text-[11px] italic text-slate-400">No prompt for this image{slot.caption ? ` · caption: ${slot.caption}` : ""}</p>
                      )}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            copyPrompt(slot);
                          }}
                          disabled={!slot.prompt}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-500 cursor-pointer disabled:opacity-40"
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy prompt
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelected(key);
                            pickForKey.current = key;
                            fileInputRef.current?.click();
                          }}
                          disabled={!!saving}
                          className="flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-bold text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
                        >
                          <Upload className="h-3.5 w-3.5" /> File
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
        {pageCount > 1 && <Pager page={safePage} pageCount={pageCount} total={posts.length} onPage={goToPage} />}
        </>
      )}
    </div>
  );
}

/** Page numbers with the first, last and nearby pages; gaps shown as "…". */
function Pager({ page, pageCount, total, onPage }) {
  const nums = [...new Set([1, page - 1, page, page + 1, pageCount])].filter((n) => n >= 1 && n <= pageCount).sort((a, b) => a - b);
  const items = [];
  nums.forEach((n, i) => {
    if (i && n - nums[i - 1] > 1) items.push(`gap-${n}`);
    items.push(n);
  });
  const from = (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const btn = "flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-bold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500">
        Posts <b className="text-slate-700">{from}–{to}</b> of <b className="text-slate-700">{total}</b> · page {page} of {pageCount}
      </p>
      {pageCount > 1 && (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onPage(page - 1)} disabled={page === 1} className={`${btn} border border-slate-200 text-slate-600 hover:bg-slate-50`} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          {items.map((n) =>
            typeof n === "string" ? (
              <span key={n} className="px-1 text-xs text-slate-400">…</span>
            ) : (
              <button
                key={n}
                type="button"
                onClick={() => onPage(n)}
                aria-current={n === page ? "page" : undefined}
                className={`${btn} ${n === page ? "bg-blue-600 text-white shadow-sm" : "border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
              >
                {n}
              </button>
            )
          )}
          <button type="button" onClick={() => onPage(page + 1)} disabled={page === pageCount} className={`${btn} border border-slate-200 text-slate-600 hover:bg-slate-50`} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
