import mongoose from "mongoose";
import ImportTask from "../models/ImportTask.js";
import Blog from "../models/Blog.js";
import logger from "../config/logger.js";
import { createAiImage } from "./imagekitController.js";

const isId = (id) => mongoose.Types.ObjectId.isValid(id);

/** Finds the content index of an inline image, even if blocks were reordered after import. */
const findInlineIndex = (blog, image) => {
  const content = blog.content || [];
  const at = content[image.blockIndex];
  if (at && at.type === "image" && (!image.prompt || at.imagePrompt === image.prompt)) return image.blockIndex;
  return content.findIndex((b) => b.type === "image" && image.prompt && b.imagePrompt === image.prompt);
};

/** Image entries a blog still needs: cover + inline figures that have a prompt but no image. */
const missingImagesFor = (blog) => {
  const images = [];
  if (blog.coverImagePrompt && !blog.coverImage) {
    images.push({ kind: "cover", prompt: blog.coverImagePrompt, status: "pending" });
  }
  let figure = 0;
  (blog.content || []).forEach((block, idx) => {
    if (block.type !== "image") return;
    figure++;
    if (block.imagePrompt && !block.src) {
      images.push({ kind: "inline", blockIndex: idx, figure, prompt: block.imagePrompt, status: "pending" });
    }
  });
  return images;
};

/**
 * Removes history items whose blog is live or deleted, drops empty runs, and marks images
 * as done when the blog already has them (e.g. generated or uploaded later in the editor).
 */
export const pruneAndSyncImportHistory = async () => {
  const tasks = await ImportTask.find();
  if (!tasks.length) return;

  const blogIds = tasks.flatMap((t) => t.items.map((i) => i.blog).filter(Boolean));
  const blogs = await Blog.find({ _id: { $in: blogIds } }).select("isPublished coverImage content").lean();
  const byId = new Map(blogs.map((b) => [String(b._id), b]));

  for (const task of tasks) {
    let changed = false;
    task.items = task.items.filter((item) => {
      if (!item.blog) return true; // save failed: kept until dismissed
      const blog = byId.get(String(item.blog));
      if (!blog || blog.isPublished) {
        changed = true;
        return false;
      }
      for (const image of item.images) {
        // Images queued for redo keep their old picture until regenerated, so don't mark them done
        if (image.status === "done" || image.redo) continue;
        const url = image.kind === "cover" ? blog.coverImage : blog.content?.[findInlineIndex(blog, image)]?.src;
        if (url) {
          image.status = "done";
          image.url = url;
          image.error = "";
          image.updatedAt = new Date();
          changed = true;
        }
      }
      return true;
    });

    // Empty runs younger than an hour may be an import that is still in progress
    if (task.items.length === 0 && task.updatedAt < new Date(Date.now() - 60 * 60 * 1000)) {
      await ImportTask.deleteOne({ _id: task._id });
    } else if (changed) {
      await task.save();
    }
  }
};

/** Admin: list import runs, newest first (after pruning/syncing). */
export const listImportTasks = async (req, res) => {
  try {
    await pruneAndSyncImportHistory();
    const tasks = await ImportTask.find({ "items.0": { $exists: true } }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, tasks });
  } catch (error) {
    logger.error(`listImportTasks error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to load import history." });
  }
};

/** Admin: start a new import run. Body: { label? } */
export const createImportTask = async (req, res) => {
  try {
    const task = await ImportTask.create({ label: req.body?.label || "Bulk import", source: "bulk-import" });
    return res.status(201).json({ success: true, task });
  } catch (error) {
    logger.error(`createImportTask error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to create import history." });
  }
};

/** Admin: record one blog's result in a run. Body: { blog, title, slug, scheduledAt, saveStatus, saveError, images[] } */
export const addImportItem = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isId(id)) return res.status(400).json({ success: false, message: "Invalid import id." });
    const { blog, title, slug, scheduledAt, saveStatus, saveError, images } = req.body || {};
    if (!title) return res.status(400).json({ success: false, message: "title is required." });

    const item = {
      blog: blog && isId(blog) ? blog : null,
      title,
      slug: slug || "",
      scheduledAt: scheduledAt || null,
      saveStatus: saveStatus === "failed" ? "failed" : "saved",
      saveError: saveError || "",
      images: Array.isArray(images) ? images.map((img) => ({ ...img, attempts: img.status === "pending" ? 0 : 1 })) : []
    };

    const task = await ImportTask.findByIdAndUpdate(id, { $push: { items: item } }, { new: true });
    if (!task) return res.status(404).json({ success: false, message: "Import not found." });
    return res.status(200).json({ success: true, item: task.items[task.items.length - 1] });
  } catch (error) {
    logger.error(`addImportItem error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to record import result." });
  }
};

/**
 * Puts an image on a history item's blog: generates it with AI, or attaches a URL you uploaded.
 * Updates the blog (cover or in-article figure) and the history entry. Returns { ok, status, message }.
 */
const fillOneImage = async (task, item, image, { url: providedUrl } = {}) => {
  if (!item.blog) return { ok: false, status: 400, message: "This blog was never saved, so there is nothing to attach the image to." };

  const blog = await Blog.findById(item.blog).select("isPublished slug coverImage content");
  if (!blog) return { ok: false, status: 404, message: "The blog no longer exists." };

  let blockIndex = null;
  if (image.kind === "inline") {
    blockIndex = findInlineIndex(blog, image);
    if (blockIndex < 0) return { ok: false, status: 409, message: "This figure was removed from the blog." };
  }

  if (!providedUrl) image.attempts += 1;
  image.updatedAt = new Date();

  try {
    const url = providedUrl || (await createAiImage({
      prompt: image.prompt,
      kind: image.kind,
      name: image.kind === "cover" ? `${blog.slug}-cover` : `${blog.slug}-figure-${image.figure || blockIndex + 1}`
    })).url;

    const before = image.kind === "cover" ? blog.coverImage || "" : blog.content[blockIndex]?.src || "";
    const update = image.kind === "cover" ? { coverImage: url } : { [`content.${blockIndex}.src`]: url };
    await Blog.updateOne({ _id: blog._id }, { $set: update });
    // The replaced picture is deleted from ImageKit (unless something else still shows it)
    if (before && before !== url) await deleteUnusedImages([before], { reason: `replaced image on "${blog.slug}"` });

    image.source = providedUrl ? "upload" : "ai";
    image.status = "done";
    image.url = url;
    image.error = "";
    image.redo = false;
    if (blockIndex !== null) image.blockIndex = blockIndex;
    await task.save();
    return { ok: true, status: 200 };
  } catch (genError) {
    image.status = "failed";
    image.error = genError.message || "Image generation failed";
    await task.save();
    return { ok: false, status: genError.status || 502, message: image.error };
  }
};

const loadImageEntry = async ({ id, itemId, imageId }) => {
  if (![id, itemId, imageId].every(isId)) return {};
  const task = await ImportTask.findById(id);
  const item = task?.items.id(itemId);
  const image = item?.images.id(imageId);
  return { task, item, image };
};

/**
 * Admin: (re)generate one missing image of a history item and attach it to the blog.
 * One image per request keeps each call well inside serverless time limits.
 */
export const retryImportImage = async (req, res) => {
  try {
    const { task, item, image } = await loadImageEntry(req.params);
    if (!image) return res.status(404).json({ success: false, message: "Image entry not found." });
    const result = await fillOneImage(task, item, image);
    return res.status(result.status).json({ success: result.ok, message: result.message, item });
  } catch (error) {
    logger.error(`retryImportImage error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Retry failed." });
  }
};

/**
 * Admin: attach an image you uploaded yourself (e.g. made in ChatGPT) to a history item.
 * Body: { url } (from POST /blogs/admin/upload-image)
 */
export const attachImportImage = async (req, res) => {
  try {
    const { url } = req.body || {};
    if (!url || typeof url !== "string" || !/^https?:\/\//.test(url)) {
      return res.status(400).json({ success: false, message: "A valid image url is required." });
    }
    const { task, item, image } = await loadImageEntry(req.params);
    if (!image) return res.status(404).json({ success: false, message: "Image entry not found." });
    const result = await fillOneImage(task, item, image, { url });
    return res.status(result.status).json({ success: result.ok, message: result.message, item });
  } catch (error) {
    logger.error(`attachImportImage error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Attach failed." });
  }
};

// Once the free quota is used up, don't call Cloudflare again until it resets (00:00 UTC)
let quotaBlockedUntil = 0;
const nextUtcMidnight = () => {
  const d = new Date();
  d.setUTCHours(24, 0, 30, 0);
  return d.getTime();
};

/**
 * Generates missing images for scheduled blogs, earliest go-live first, until the time budget or
 * the daily free quota runs out. Untracked scheduled blogs with missing images are tracked first.
 * Used by the daily cron (production) and an interval (local dev).
 */
export const autofillMissingImages = async ({ timeBudgetMs = 25 * 1000, maxImages = 50 } = {}) => {
  const summary = { generated: 0, failed: 0, remaining: 0, stoppedBy: null };
  if (Date.now() < quotaBlockedUntil) return { ...summary, stoppedBy: "quota" };

  await trackUntrackedScheduledBlogs();
  await pruneAndSyncImportHistory();

  const tasks = await ImportTask.find({ "items.0": { $exists: true } });
  const jobs = tasks
    .flatMap((task) => task.items.filter((item) => item.blog).flatMap((item) =>
      item.images.filter((img) => img.status !== "done").map((image) => ({ task, item, image }))))
    .sort((a, b) => new Date(a.item.scheduledAt || 8.64e15) - new Date(b.item.scheduledAt || 8.64e15));

  const started = Date.now();
  for (let i = 0; i < jobs.length; i++) {
    if (summary.generated + summary.failed >= maxImages) { summary.stoppedBy = "max"; summary.remaining = jobs.length - i; break; }
    if (Date.now() - started > timeBudgetMs) { summary.stoppedBy = "time"; summary.remaining = jobs.length - i; break; }

    const { task, item, image } = jobs[i];
    const result = await fillOneImage(task, item, image);
    if (result.ok) {
      summary.generated++;
    } else {
      summary.failed++;
      if (result.status === 429) {
        quotaBlockedUntil = nextUtcMidnight();
        summary.stoppedBy = "quota";
        summary.remaining = jobs.length - i;
        break;
      }
    }
  }

  if (summary.generated || summary.failed) {
    logger.info(`Image autofill: ${summary.generated} generated, ${summary.failed} failed, ${summary.remaining} remaining${summary.stoppedBy ? ` (stopped: ${summary.stoppedBy})` : ""}`);
  }
  return summary;
};

/**
 * Admin: queue images to be regenerated (e.g. after switching to a better model).
 * Body: { itemId?, imageId? } - omit both for the whole run. The current images stay on the blogs
 * until the new ones are generated (by Retry, or the daily earliest-first autofill).
 */
export const queueImageRedo = async (req, res) => {
  const { id } = req.params;
  const { itemId, imageId } = req.body || {};
  if (!isId(id)) return res.status(400).json({ success: false, message: "Invalid import id." });
  try {
    const task = await ImportTask.findById(id);
    if (!task) return res.status(404).json({ success: false, message: "Import not found." });

    let queued = 0;
    for (const item of task.items) {
      if (!item.blog || (itemId && String(item._id) !== String(itemId))) continue;
      for (const image of item.images) {
        if (imageId && String(image._id) !== String(imageId)) continue;
        if (!image.prompt) continue;
        image.status = "pending";
        image.redo = true;
        image.error = "";
        image.updatedAt = new Date();
        queued++;
      }
    }
    await task.save();
    return res.status(200).json({ success: true, queued, task });
  } catch (error) {
    logger.error(`queueImageRedo error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to queue images for redo." });
  }
};

/** Admin: run the earliest-first autofill now. */
export const runAutofillNow = async (req, res) => {
  try {
    const summary = await autofillMissingImages({ timeBudgetMs: 25 * 1000 });
    return res.status(200).json({ success: true, summary });
  } catch (error) {
    logger.error(`runAutofillNow error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Autofill failed." });
  }
};


/**
 * Admin: build a history run from scheduled (not yet live) blogs that are missing images
 * and aren't already tracked, e.g. posts imported before history existed.
 */
/** Creates a "scan" run for scheduled blogs with missing images that no run tracks yet. Returns the run or null. */
export const trackUntrackedScheduledBlogs = async () => {
  const tracked = new Set(
    (await ImportTask.find().select("items.blog").lean()).flatMap((t) => t.items.map((i) => String(i.blog)))
  );

  const blogs = await Blog.find({ isPublished: false, scheduledAt: { $ne: null } })
    .select("title slug scheduledAt coverImage coverImagePrompt content")
    .sort({ scheduledAt: 1 })
    .lean();

  const items = blogs
    .filter((b) => !tracked.has(String(b._id)))
    .map((b) => ({ blog: b._id, title: b.title, slug: b.slug, scheduledAt: b.scheduledAt, images: missingImagesFor(b) }))
    .filter((i) => i.images.length > 0);

  if (!items.length) return null;
  return ImportTask.create({ label: "Missing images scan", source: "scan", items });
};

export const scanMissingImages = async (req, res) => {
  try {
    await pruneAndSyncImportHistory();
    const task = await trackUntrackedScheduledBlogs();
    if (!task) {
      return res.status(200).json({ success: true, task: null, message: "No untracked scheduled blogs are missing images." });
    }
    return res.status(201).json({ success: true, task, message: `Found ${task.items.length} scheduled blog(s) with missing images.` });
  } catch (error) {
    logger.error(`scanMissingImages error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Scan failed." });
  }
};

/** Admin: remove one item from a run (e.g. a failed save you have dealt with). */
export const deleteImportItem = async (req, res) => {
  const { id, itemId } = req.params;
  if (!isId(id) || !isId(itemId)) return res.status(400).json({ success: false, message: "Invalid id." });
  try {
    const task = await ImportTask.findByIdAndUpdate(id, { $pull: { items: { _id: itemId } } }, { new: true });
    if (task && task.items.length === 0) await ImportTask.deleteOne({ _id: id });
    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error(`deleteImportItem error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to remove item." });
  }
};

/** Admin: delete a whole run from history (blogs are not touched). */
export const deleteImportTask = async (req, res) => {
  const { id } = req.params;
  if (!isId(id)) return res.status(400).json({ success: false, message: "Invalid id." });
  try {
    await ImportTask.deleteOne({ _id: id });
    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error(`deleteImportTask error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to delete import history." });
  }
};
