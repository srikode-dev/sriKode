import Blog from "../models/Blog.js";
import ImportTask from "../models/ImportTask.js";
import logger from "../config/logger.js";
import { deleteUnusedImages, blogImageUrls } from "../services/imageCleanupService.js";
import { forgetUnsentShares } from "../services/social/index.js";

// "Upcoming" = not live yet and either scheduled or paused by "Pause all"
const UPCOMING = { isPublished: false, $or: [{ scheduledAt: { $ne: null } }, { pausedScheduleAt: { $ne: null } }] };

// Strips Mongo-only fields (_id etc.) from content blocks so the backup re-imports cleanly
const cleanBlocks = (blocks = []) => blocks.map(({ _id, ...rest }) => rest); // eslint-disable-line no-unused-vars

/** Admin: counts for the Start Fresh panel. */
export const getUpcomingSummary = async (req, res) => {
  try {
    const [scheduled, paused, next] = await Promise.all([
      Blog.countDocuments({ isPublished: false, scheduledAt: { $ne: null } }),
      Blog.countDocuments({ isPublished: false, scheduledAt: null, pausedScheduleAt: { $ne: null } }),
      Blog.findOne({ isPublished: false, scheduledAt: { $ne: null } }).sort({ scheduledAt: 1 }).select("title scheduledAt").lean()
    ]);
    return res.status(200).json({ success: true, scheduled, paused, next });
  } catch (error) {
    logger.error(`getUpcomingSummary error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Failed to load schedule summary." });
  }
};

/**
 * Admin: download every upcoming (scheduled or paused) post as a JSON array.
 * The file can be uploaded on the Bulk Import page to restore the posts.
 */
export const backupUpcoming = async (req, res) => {
  try {
    const blogs = await Blog.find(UPCOMING).sort({ scheduledAt: 1, pausedScheduleAt: 1 }).lean();
    const backup = blogs.map((b) => ({
      title: b.title,
      slug: b.slug,
      excerpt: b.excerpt,
      description: b.description || "",
      category: b.category,
      tags: b.tags || [],
      difficulty: b.difficulty,
      coverImage: b.coverImage || "",
      coverImagePrompt: b.coverImagePrompt || "",
      githubUrl: b.githubUrl || "",
      liveUrl: b.liveUrl || "",
      videoUrl: b.videoUrl || "",
      isFeatured: !!b.isFeatured,
      isPublished: false,
      scheduledAt: b.scheduledAt || b.pausedScheduleAt || null,
      seo: { title: b.seo?.title || "", description: b.seo?.description || "", keywords: b.seo?.keywords || [] },
      content: cleanBlocks(b.content),
      faq: cleanBlocks(b.faq)
    }));
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    res.setHeader("Content-Disposition", `attachment; filename="srikode-scheduled-backup-${stamp}.json"`);
    return res.status(200).json(backup);
  } catch (error) {
    logger.error(`backupUpcoming error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Backup failed." });
  }
};

/** Admin: pause every scheduled post (nothing goes live); their times are kept for Resume. */
export const pauseAllScheduled = async (req, res) => {
  try {
    const result = await Blog.updateMany(
      { isPublished: false, scheduledAt: { $ne: null } },
      [{ $set: { pausedScheduleAt: "$scheduledAt", scheduledAt: null } }],
      { updatePipeline: true } // copy one field into another (Mongoose 9 needs this opt-in)
    );
    logger.info(`Paused ${result.modifiedCount} scheduled blog(s)`);
    return res.status(200).json({ success: true, paused: result.modifiedCount });
  } catch (error) {
    logger.error(`pauseAllScheduled error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Pause failed." });
  }
};

/**
 * Admin: resume paused posts at their original times. Posts whose time already passed stay paused
 * (so they don't all go live at once); they're reported back so they can be rescheduled.
 */
export const resumeAllScheduled = async (req, res) => {
  try {
    const now = new Date();
    const resumed = await Blog.updateMany(
      { isPublished: false, scheduledAt: null, pausedScheduleAt: { $gt: now } },
      [{ $set: { scheduledAt: "$pausedScheduleAt", pausedScheduleAt: null } }],
      { updatePipeline: true }
    );
    const overdue = await Blog.find({ isPublished: false, scheduledAt: null, pausedScheduleAt: { $ne: null, $lte: now } })
      .select("title pausedScheduleAt")
      .lean();
    logger.info(`Resumed ${resumed.modifiedCount} paused blog(s); ${overdue.length} past their time`);
    return res.status(200).json({ success: true, resumed: resumed.modifiedCount, overdue });
  } catch (error) {
    logger.error(`resumeAllScheduled error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Resume failed." });
  }
};

/**
 * Admin: permanently delete every upcoming (scheduled or paused) post. Live posts and plain drafts
 * are never touched. Body must be { confirm: "DELETE" }. Download a backup first.
 */
export const deleteAllUpcoming = async (req, res) => {
  if (req.body?.confirm !== "DELETE") {
    return res.status(400).json({ success: false, message: 'Send { "confirm": "DELETE" } to delete all upcoming posts.' });
  }
  try {
    const upcoming = await Blog.find(UPCOMING).select("_id coverImage content").lean();
    const ids = upcoming.map((b) => b._id);
    const result = await Blog.deleteMany({ _id: { $in: ids }, isPublished: false });
    await forgetUnsentShares(ids);
    // Their history entries are no longer useful
    await ImportTask.updateMany({ "items.blog": { $in: ids } }, { $pull: { items: { blog: { $in: ids } } } });
    await ImportTask.deleteMany({ items: { $size: 0 } });
    // Their images go too (anything still shown on the site is kept)
    const images = await deleteUnusedImages(upcoming.flatMap(blogImageUrls), { reason: "Start Fresh delete" });
    logger.warn(`Deleted ${result.deletedCount} upcoming (unpublished scheduled/paused) blog(s) via Start Fresh, ${images.deleted} image(s) removed from ImageKit`);
    return res.status(200).json({ success: true, deleted: result.deletedCount, imagesDeleted: images.deleted });
  } catch (error) {
    logger.error(`deleteAllUpcoming error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Delete failed." });
  }
};
