import mongoose from "mongoose";
import Blog from "../models/Blog.js";
import logger from "../config/logger.js";
import { deleteUnusedImages, imageKitPathFromUrl } from "../services/imageCleanupService.js";

const statusOf = (b) => (b.isPublished ? "published" : b.scheduledAt ? "scheduled" : b.pausedScheduleAt ? "paused" : "draft");
const ORDER = { scheduled: 0, paused: 1, draft: 2, published: 3 };

/**
 * Every image slot (cover + each image block) of every post, for filling images on one screen.
 * A slot is listed when it has a prompt or is missing its image. ?show=missing (default) lists only empty slots.
 * Posts are ordered: scheduled (soonest first), paused, drafts, then live posts (newest first).
 */
export const listImageSlots = async (req, res) => {
  try {
    const onlyMissing = req.query.show !== "all";
    const blogs = await Blog.find()
      .select("title slug isPublished scheduledAt pausedScheduleAt createdAt updatedAt coverImage coverImagePrompt content")
      .lean();

    let totalSlots = 0;
    let missingSlots = 0;
    const posts = [];
    for (const b of blogs) {
      const slots = [];
      const add = (slot) => {
        if (!slot.prompt && slot.url) return; // nothing to do for a filled slot without a prompt
        totalSlots += 1;
        if (!slot.url) missingSlots += 1;
        if (!onlyMissing || !slot.url) slots.push(slot);
      };
      add({ slot: "cover", kind: "cover", prompt: b.coverImagePrompt || "", url: b.coverImage || "", alt: b.title });
      // Content blocks have no ids, so a figure is identified by its position in the post ("block-3")
      let figure = 0;
      (b.content || []).forEach((block, index) => {
        if (block.type !== "image") return;
        figure += 1;
        add({
          slot: `block-${index}`,
          kind: "inline",
          figure,
          prompt: block.imagePrompt || "",
          url: block.src || "",
          alt: block.alt || "",
          caption: block.caption || ""
        });
      });
      if (!slots.length) continue;
      const status = statusOf(b);
      posts.push({
        blogId: String(b._id),
        title: b.title,
        slug: b.slug,
        status,
        goLiveAt: b.scheduledAt || b.pausedScheduleAt || (b.isPublished ? b.createdAt : null),
        updatedAt: b.updatedAt,
        slots
      });
    }

    posts.sort((a, b) => {
      if (ORDER[a.status] !== ORDER[b.status]) return ORDER[a.status] - ORDER[b.status];
      if (a.status === "scheduled" || a.status === "paused") return new Date(a.goLiveAt) - new Date(b.goLiveAt);
      if (a.status === "draft") return new Date(b.updatedAt) - new Date(a.updatedAt);
      return new Date(b.goLiveAt) - new Date(a.goLiveAt);
    });

    return res.json({ success: true, posts, totals: { slots: totalSlots, missing: missingSlots, filled: totalSlots - missingSlots } });
  } catch (error) {
    logger.error(`listImageSlots error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load image slots." });
  }
};

/**
 * Saves many images at once. Body: { items: [{ blogId, slot: "cover" | "block-<index>", url }] } (max 200).
 * The URLs must be images already uploaded to our ImageKit (POST /blogs/admin/upload-image).
 * Replaced images are deleted from ImageKit unless something else still uses them.
 */
export const saveImageSlots = async (req, res) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!items.length) return res.status(400).json({ success: false, message: "Nothing to save." });
  if (items.length > 200) return res.status(400).json({ success: false, message: "Save at most 200 images at a time." });

  const results = [];
  const replaced = [];
  const byBlog = new Map();
  for (const it of items) {
    const base = { blogId: it?.blogId, slot: it?.slot };
    if (!mongoose.Types.ObjectId.isValid(it?.blogId) || typeof it?.slot !== "string") {
      results.push({ ...base, ok: false, error: "Bad blog or slot." });
    } else if (!imageKitPathFromUrl(it.url)) {
      results.push({ ...base, ok: false, error: "Upload the image first (only your ImageKit images can be saved)." });
    } else {
      byBlog.set(it.blogId, [...(byBlog.get(it.blogId) || []), it]);
    }
  }

  for (const [blogId, list] of byBlog) {
    try {
      const blog = await Blog.findById(blogId).select("slug coverImage content").lean();
      if (!blog) {
        list.forEach((it) => results.push({ blogId, slot: it.slot, ok: false, error: "The post no longer exists." }));
        continue;
      }
      const set = {};
      for (const it of list) {
        if (it.slot === "cover") {
          if (blog.coverImage && blog.coverImage !== it.url) replaced.push(blog.coverImage);
          set.coverImage = it.url;
        } else {
          const idx = Number((it.slot.match(/^block-(\d+)$/) || [])[1] ?? -1);
          if (idx < 0 || blog.content?.[idx]?.type !== "image") {
            results.push({ blogId, slot: it.slot, ok: false, error: "This figure was removed from the post." });
            continue;
          }
          // The post was edited since the page loaded (figures moved): refuse rather than fill the wrong figure
          if (typeof it.prompt === "string" && it.prompt !== (blog.content[idx].imagePrompt || "")) {
            results.push({ blogId, slot: it.slot, ok: false, error: "This post's figures changed since you opened Image Studio. Refresh and try again." });
            continue;
          }
          const old = blog.content[idx].src;
          if (old && old !== it.url) replaced.push(old);
          set[`content.${idx}.src`] = it.url;
        }
        results.push({ blogId, slot: it.slot, ok: true, url: it.url });
      }
      if (Object.keys(set).length) await Blog.updateOne({ _id: blog._id }, { $set: set });
    } catch (error) {
      logger.error(`saveImageSlots ${blogId}: ${error.message}`);
      list.forEach((it) => results.push({ blogId, slot: it.slot, ok: false, error: "Save failed." }));
    }
  }

  const cleanup = replaced.length ? await deleteUnusedImages(replaced, { reason: "Image Studio replace" }) : { deleted: 0 };
  const saved = results.filter((r) => r.ok).length;
  logger.info(`Image Studio: saved ${saved} image(s), ${results.length - saved} failed, ${cleanup.deleted} old image(s) removed`);
  return res.json({ success: true, saved, failed: results.length - saved, results, oldImagesDeleted: cleanup.deleted });
};
