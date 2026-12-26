import axiosInstance from "../api/axiosInstance.js";
import { parseBlogInput } from "./markdownParser.js";

// ── Splitting a file that contains one or many blogs ───────────────────────────

// Separator lines between blogs: "==== BLOG 3 of 30 ... ====" or long rows of = / -
const SEPARATOR_LINE = /^(=+\s*BLOG\b.*=+|={10,}|-{20,})$/i;

/**
 * Splits raw text into individual blog sources.
 * - JSON: an array of blog objects, or a single object.
 * - Markdown: a new blog starts at every "---" line followed by a "title:" line.
 */
export const splitBlogSources = (rawText) => {
  const text = (rawText || "").replace(/\r\n/g, "\n").trim();
  if (!text) return [];

  if (text.startsWith("[") || text.startsWith("{")) {
    try {
      const data = JSON.parse(text);
      const items = Array.isArray(data) ? data : [data];
      return items.filter((item) => item && typeof item === "object").map((item) => JSON.stringify(item));
    } catch {
      // Not valid JSON: fall through to markdown splitting
    }
  }

  const lines = text.split("\n");
  const starts = [];
  const prevNonEmpty = (i) => {
    let k = i - 1;
    while (k >= 0 && !lines[k].trim()) k--;
    return k >= 0 ? lines[k].trim() : null;
  };
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // Example frontmatter inside a code block is part of the post, not the start of a new one
    if (/^(```|~~~)/.test(line)) inFence = !inFence;
    if (inFence) continue;
    if (line === "---") {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && /^title\s*:/i.test(lines[j].trim())) starts.push(i);
    } else if (/^title\s*:/i.test(line)) {
      // Frontmatter whose opening "---" was forgotten: "title:" right after a separator line (or at the top)
      const prev = prevNonEmpty(i);
      if (prev === null || SEPARATOR_LINE.test(prev)) starts.push(i);
    }
  }

  // No frontmatter at all: treat the whole text as one blog
  if (starts.length === 0) return [text];

  return starts.map((start, idx) => {
    const end = idx + 1 < starts.length ? starts[idx + 1] : lines.length;
    const chunk = lines.slice(start, end);
    if (chunk[0].trim() !== "---") chunk.unshift("---");
    // Drop trailing separator / blank lines so they don't become paragraphs
    while (chunk.length && (!chunk[chunk.length - 1].trim() || SEPARATOR_LINE.test(chunk[chunk.length - 1].trim()))) {
      chunk.pop();
    }
    return chunk.join("\n");
  });
};

/**
 * Parses every blog in the text. Returns [{ index, parsed, error }].
 */
export const parseBlogSources = (rawText) =>
  splitBlogSources(rawText).map((source, index) => {
    try {
      return { index, parsed: parseBlogInput(source), error: null };
    } catch (err) {
      return { index, parsed: null, error: err.message || "Could not parse this blog" };
    }
  });

// ── Scheduling: one post per day at 10:00 AM IST ───────────────────────────────

export const PUBLISH_HOUR_IST = 10;
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** "YYYY-MM-DD" of a date as seen in India */
export const toIstDateString = (date) => new Date(date.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);

/** Adds whole days to a "YYYY-MM-DD" string */
export const addDays = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** ISO timestamp for 10:00 AM IST on the given "YYYY-MM-DD" */
export const istSlotToIso = (dateStr) =>
  new Date(`${dateStr}T${String(PUBLISH_HOUR_IST).padStart(2, "0")}:00:00+05:30`).toISOString();

/**
 * First free day for a new batch: the day after the latest already-scheduled post,
 * or tomorrow (IST) if nothing is queued.
 */
export const suggestStartDate = (existingBlogs = []) => {
  const tomorrow = addDays(toIstDateString(new Date()), 1);
  const latest = existingBlogs
    .filter((b) => !b.isPublished && b.scheduledAt)
    .map((b) => toIstDateString(new Date(b.scheduledAt)))
    .sort()
    .pop();
  if (!latest) return tomorrow;
  const next = addDays(latest, 1);
  return next > tomorrow ? next : tomorrow;
};

/** "Fri, 19 Dec 2026, 10:00 am" shown in IST regardless of the browser's timezone */
export const formatIst = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

// ── Payload & AI images ────────────────────────────────────────────────────────

export const slugifyTitle = (text) =>
  // Mirrors the API's slugify so "already exists" checks match the slug the server stores
  String(text || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Builds the create-blog request body from parsed import data, scheduled (not published). */
export const toBlogPayload = (parsed, scheduledAtIso, { coverImage, content } = {}) => ({
  title: parsed.title,
  slug: slugifyTitle(parsed.slug || parsed.title),
  excerpt: parsed.excerpt || `${parsed.title} - SriKode Article`,
  description: parsed.description || parsed.excerpt || "",
  category: parsed.category || "React",
  tags: parsed.tags || [],
  difficulty: parsed.difficulty || "Beginner",
  coverImage: coverImage ?? parsed.coverImage ?? "",
  coverImagePrompt: parsed.coverImagePrompt || "",
  githubUrl: parsed.githubUrl || "",
  liveUrl: parsed.liveUrl || "",
  videoUrl: parsed.videoUrl || "",
  content: content ?? parsed.content ?? [],
  faq: parsed.faq || [],
  isPublished: false,
  scheduledAt: scheduledAtIso,
  isFeatured: !!parsed.isFeatured,
  seo: {
    title: parsed.seo?.title || parsed.title,
    description: parsed.seo?.description || parsed.excerpt || "",
    keywords: parsed.seo?.keywords || [],
  },
});

/** Image blocks that still need an image */
export const pendingInlineImages = (content = []) =>
  content.map((block, idx) => ({ block, idx })).filter(({ block }) => block.type === "image" && !block.src);

const apiError = (err, fallback) => new Error(err.response?.data?.message || err.message || fallback, { cause: err });

// ── Image Studio: fill every post's images on one screen ───────────────────────

export const imageStudioApi = {
  /** show: "missing" (default) or "all". Resolves to { posts, totals }. */
  list: async (show = "missing") => {
    try {
      return (await axiosInstance.get("/blogs/admin/image-studio", { params: { show } })).data;
    } catch (err) {
      throw apiError(err, "Couldn't load image slots");
    }
  },
  /** items: [{ blogId, slot, url }]. Resolves to { saved, failed, results, oldImagesDeleted }. */
  save: async (items) => {
    try {
      return (await axiosInstance.post("/blogs/admin/image-studio", { items }, { timeout: 90 * 1000 })).data;
    } catch (err) {
      throw apiError(err, "Saving failed");
    }
  },
};

const MAX_UPLOAD_BYTES = 3.8 * 1024 * 1024; // the API accepts up to 4MB

/** Re-encodes big images (ChatGPT/Gemini PNGs can be 3-6MB) as high-quality JPEG so they fit the upload limit. */
const shrinkIfNeeded = async (file) => {
  if (file.size <= MAX_UPLOAD_BYTES) return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.92, 0.85, 0.75]) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_UPLOAD_BYTES) return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" });
  }
  throw new Error(`${file.name} is too large even after compression.`);
};

/** Uploads an image through the API's WebP + ImageKit pipeline; resolves to its URL. */
export const uploadImageFile = async (file) => {
  const form = new FormData();
  form.append("image", await shrinkIfNeeded(file));
  try {
    const { data } = await axiosInstance.post("/blogs/admin/upload-image", form, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 60 * 1000,
    });
    return data.url;
  } catch (err) {
    throw apiError(err, `Upload of ${file.name} failed`);
  }
};

/** File name expected for a slot: "<slug>-cover" or "<slug>-figure-<n>" (any image extension). */
export const expectedImageName = (slug, slot) => (slot.kind === "cover" ? `${slug}-cover` : `${slug}-figure-${slot.figure}`);

/**
 * Matches dropped files to Image Studio slots by name. Accepts "<slug>-cover", "<slug>" (cover),
 * "<slug>-figure-2", "<slug>-fig-2" or "<slug>-2". Returns { matches: [{ file, post, slot }], unmatched: [file] }.
 */
export const matchImageFiles = (posts, files) => {
  const targets = posts.flatMap((post) => post.slots.map((slot) => ({ post, slot, slug: post.slug.toLowerCase() })));
  // Longest slug first so "react-hooks-advanced" isn't claimed by "react-hooks"
  targets.sort((a, b) => b.slug.length - a.slug.length);

  const matches = [];
  const unmatched = [];
  for (const file of files) {
    const base = file.name.toLowerCase().replace(/\.[a-z0-9]+$/, "").trim();
    const target = targets.find(({ slug, slot }) => {
      if (!base.startsWith(slug)) return false;
      const rest = base.slice(slug.length).replace(/^[-_\s]+/, "");
      if (slot.kind === "cover") return rest === "" || rest === "cover";
      const n = String(slot.figure);
      return rest === `figure-${n}` || rest === `fig-${n}` || rest === `figure${n}` || rest === n;
    });
    if (target) matches.push({ file, post: target.post, slot: target.slot });
    else unmatched.push(file);
  }
  return { matches, unmatched };
};


// ── Start fresh: backup / pause / resume / delete upcoming posts ───────────────

export const scheduleApi = {
  summary: async () => (await axiosInstance.get("/blogs/admin/scheduled/summary")).data,
  /** Downloads all scheduled + paused posts as a JSON file (re-importable on Bulk Import). Returns the count. */
  downloadBackup: async () => {
    const { data } = await axiosInstance.get("/blogs/admin/scheduled/backup");
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `srikode-scheduled-backup-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    return Array.isArray(data) ? data.length : 0;
  },
  /** time: "HH:mm" to pause or resume only that slot; leave out for all. */
  pause: async (time) => (await axiosInstance.post("/blogs/admin/scheduled/pause", time ? { time } : {})).data,
  resume: async (time) => (await axiosInstance.post("/blogs/admin/scheduled/resume", time ? { time } : {})).data,
  /** Moves upcoming posts by days (negative = earlier), keeping their time of day. */
  shift: async (days, time) => (await axiosInstance.post("/blogs/admin/scheduled/shift", { days, ...(time ? { time } : {}) })).data,
  /** Re-plans the queue in order into the given daily times from start ("YYYY-MM-DD"). */
  spread: async ({ start, times, includePaused }) =>
    (await axiosInstance.post("/blogs/admin/scheduled/spread", { start, times, includePaused })).data,
  deleteAll: async () => (await axiosInstance.post("/blogs/admin/scheduled/delete-all", { confirm: "DELETE" })).data,
};
