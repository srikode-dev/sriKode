import mongoose from "mongoose";
import Blog from "../models/Blog.js";
import { checkPost, fingerprint } from "../services/contentCheck.js";

const FIELDS = "title slug isPublished scheduledAt seo excerpt description category tags coverImage content faq updatedAt";

const loadPosts = () => Blog.find({}).select(FIELDS).lean();

/**
 * POST /blogs/admin/content-check
 * Body: the post as the editor holds it (saved or not). `_id` excludes the
 * saved copy of the same post from the comparison.
 */
export const checkDraft = async (req, res) => {
  try {
    const post = req.body || {};
    if (!Array.isArray(post.content) || !post.content.length) {
      return res.status(400).json({ success: false, message: "Add some content blocks first, then run the check." });
    }
    const selfId = mongoose.isValidObjectId(post._id) ? String(post._id) : null;
    const others = (await loadPosts()).filter((p) => String(p._id) !== selfId).map(fingerprint);
    const report = checkPost({ ...post, _id: selfId || undefined }, others, { detail: true });
    res.json({ success: true, report, comparedWith: others.length });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/** GET /blogs/admin/content-check/overview — every post scored, worst first. */
export const checkOverview = async (_req, res) => {
  try {
    const posts = await loadPosts();
    const fps = posts.map(fingerprint);
    const rows = posts.map((p) => {
      const r = checkPost(p, fps, { detail: false });
      const top = r.matches.find((m) => m.overlap > 0) || null;
      return {
        id: String(p._id),
        title: p.title,
        slug: p.slug,
        status: p.isPublished ? "live" : p.scheduledAt ? "scheduled" : "draft",
        updatedAt: p.updatedAt,
        score: r.score,
        grade: r.grade,
        originality: r.originality,
        words: r.stats.words,
        fails: r.counts.fail,
        warns: r.counts.warn,
        topMatch: top ? { id: top.id, title: top.title, overlap: top.overlap } : null,
        issues: r.checks.filter((c) => c.status === "fail" || c.status === "warn").map((c) => c.label)
      };
    });
    rows.sort((a, b) => a.score - b.score);
    res.json({ success: true, posts: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
