import Blog from "../models/Blog.js";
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
    // Per go-live time of day (India), for pausing or resuming one slot
    const upcoming = await Blog.find(UPCOMING).select("scheduledAt pausedScheduleAt").lean();
    const slots = {};
    for (const p of upcoming) {
      const t = istTime(p.scheduledAt || p.pausedScheduleAt);
      slots[t] ??= { time: t, scheduled: 0, paused: 0 };
      slots[t][p.scheduledAt ? "scheduled" : "paused"] += 1;
    }
    const bySlot = Object.values(slots).sort((a, b) => a.time.localeCompare(b.time));
    return res.status(200).json({ success: true, scheduled, paused, next, bySlot });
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

// ── Slots: posts are grouped by their go-live time of day in India ───────────────
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const istTime = (d) => new Date(new Date(d).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
const slotDate = (day, time) => new Date(`${day}T${time}:00+05:30`);
const addDaysStr = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Reads an optional slot time ("HH:mm") from the body. Returns { time } or { error }. */
const readTime = (body) => {
  const time = body?.time;
  if (time === undefined || time === null || time === "") return { time: null };
  return TIME_RE.test(String(time)) ? { time: String(time) } : { error: "Times must look like 10:00 or 16:30." };
};

/** Admin: pause scheduled posts (all, or only one slot time); their times are kept for Resume. */
export const pauseAllScheduled = async (req, res) => {
  const { time, error } = readTime(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    let filter = { isPublished: false, scheduledAt: { $ne: null } };
    if (time) {
      const posts = await Blog.find(filter).select("_id scheduledAt").lean();
      filter = { ...filter, _id: { $in: posts.filter((p) => istTime(p.scheduledAt) === time).map((p) => p._id) } };
    }
    const result = await Blog.updateMany(
      filter,
      [{ $set: { pausedScheduleAt: "$scheduledAt", scheduledAt: null } }],
      { updatePipeline: true } // copy one field into another (Mongoose 9 needs this opt-in)
    );
    logger.info(`Paused ${result.modifiedCount} scheduled blog(s)${time ? ` in the ${time} slot` : ""}`);
    return res.status(200).json({ success: true, paused: result.modifiedCount });
  } catch (err) {
    logger.error(`pauseAllScheduled error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Pause failed." });
  }
};

/**
 * Admin: resume paused posts (all, or only one slot time) at their original times. Posts whose time
 * already passed stay paused (so they don't all go live at once); they're reported back so they can be rescheduled.
 */
export const resumeAllScheduled = async (req, res) => {
  const { time, error } = readTime(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const now = new Date();
    const paused = await Blog.find({ isPublished: false, scheduledAt: null, pausedScheduleAt: { $ne: null } })
      .select("_id title pausedScheduleAt")
      .lean();
    const inSlot = time ? paused.filter((p) => istTime(p.pausedScheduleAt) === time) : paused;
    const due = inSlot.filter((p) => new Date(p.pausedScheduleAt) > now);
    const resumed = await Blog.updateMany(
      { _id: { $in: due.map((p) => p._id) }, isPublished: false, scheduledAt: null },
      [{ $set: { scheduledAt: "$pausedScheduleAt", pausedScheduleAt: null } }],
      { updatePipeline: true }
    );
    const overdue = inSlot.filter((p) => new Date(p.pausedScheduleAt) <= now).map(({ title, pausedScheduleAt }) => ({ title, pausedScheduleAt }));
    logger.info(`Resumed ${resumed.modifiedCount} paused blog(s)${time ? ` in the ${time} slot` : ""}; ${overdue.length} past their time`);
    return res.status(200).json({ success: true, resumed: resumed.modifiedCount, overdue });
  } catch (err) {
    logger.error(`resumeAllScheduled error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Resume failed." });
  }
};

/**
 * Admin: move upcoming posts by a number of days, keeping their time of day.
 * Body: { days: -365..365 (not 0), time?: "HH:mm" (one slot only) }. Paused posts move too and stay paused.
 * A scheduled post that would land in the past is left where it is and reported.
 */
export const shiftUpcoming = async (req, res) => {
  const days = Number(req.body?.days);
  if (!Number.isInteger(days) || days === 0 || Math.abs(days) > 365) {
    return res.status(400).json({ success: false, message: "Days must be a whole number between -365 and 365, not 0." });
  }
  const { time, error } = readTime(req.body);
  if (error) return res.status(400).json({ success: false, message: error });
  try {
    const now = new Date();
    const posts = (await Blog.find(UPCOMING).select("_id title scheduledAt pausedScheduleAt").lean())
      .filter((p) => !time || istTime(p.scheduledAt || p.pausedScheduleAt) === time);
    const ops = [];
    const skipped = [];
    for (const p of posts) {
      const field = p.scheduledAt ? "scheduledAt" : "pausedScheduleAt";
      const next = new Date(new Date(p[field]).getTime() + days * 864e5);
      if (field === "scheduledAt" && next <= now) {
        skipped.push({ title: p.title, at: p.scheduledAt });
        continue;
      }
      ops.push({ updateOne: { filter: { _id: p._id, isPublished: false }, update: { $set: { [field]: next } } } });
    }
    const result = ops.length ? await Blog.bulkWrite(ops) : { modifiedCount: 0 };
    logger.info(`Shifted ${result.modifiedCount} upcoming blog(s) by ${days} day(s)${time ? ` in the ${time} slot` : ""}; ${skipped.length} skipped`);
    return res.status(200).json({ success: true, moved: result.modifiedCount, skipped });
  } catch (err) {
    logger.error(`shiftUpcoming error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Moving the posts failed." });
  }
};

/**
 * Admin: re-plan the queue in its current order, filling the chosen slot times day after day.
 * Body: { start: "YYYY-MM-DD", times: ["10:00", ...] (1-8), includePaused?: boolean }.
 * With times ["10:00"] that is one post a day; with two times, two a day. Paused posts that are
 * included become scheduled again.
 */
export const spreadUpcoming = async (req, res) => {
  const { start, includePaused = false } = req.body || {};
  const times = [...new Set(Array.isArray(req.body?.times) ? req.body.times.map(String) : [])].sort();
  if (!DATE_RE.test(String(start || ""))) return res.status(400).json({ success: false, message: "Pick a start date." });
  if (!times.length || times.length > 8 || times.some((t) => !TIME_RE.test(t))) {
    return res.status(400).json({ success: false, message: "Pick at least one time, like 10:00." });
  }
  try {
    const now = new Date();
    const filter = includePaused ? UPCOMING : { isPublished: false, scheduledAt: { $ne: null } };
    const posts = (await Blog.find(filter).select("_id scheduledAt pausedScheduleAt").lean()).sort(
      (a, b) => new Date(a.scheduledAt || a.pausedScheduleAt) - new Date(b.scheduledAt || b.pausedScheduleAt)
    );
    if (!posts.length) return res.status(200).json({ success: true, moved: 0 });

    // Every slot from the start date on, skipping any that has already passed today
    const plan = [];
    for (let day = String(start), guard = 0; plan.length < posts.length && guard < 3700; day = addDaysStr(day, 1), guard++) {
      for (const t of times) {
        const at = slotDate(day, t);
        if (at > now && plan.length < posts.length) plan.push(at);
      }
    }
    const ops = posts.map((p, i) => ({
      updateOne: { filter: { _id: p._id, isPublished: false }, update: { $set: { scheduledAt: plan[i], pausedScheduleAt: null } } }
    }));
    const result = await Blog.bulkWrite(ops);
    logger.info(`Spread ${result.modifiedCount} upcoming blog(s) from ${start} at ${times.join(", ")}`);
    return res.status(200).json({ success: true, moved: result.modifiedCount, first: plan[0], last: plan[plan.length - 1] });
  } catch (err) {
    logger.error(`spreadUpcoming error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Re-planning the queue failed." });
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
    // Their images go too (anything still shown on the site is kept)
    const images = await deleteUnusedImages(upcoming.flatMap(blogImageUrls), { reason: "Start Fresh delete" });
    logger.warn(`Deleted ${result.deletedCount} upcoming (unpublished scheduled/paused) blog(s) via Start Fresh, ${images.deleted} image(s) removed from ImageKit`);
    return res.status(200).json({ success: true, deleted: result.deletedCount, imagesDeleted: images.deleted });
  } catch (error) {
    logger.error(`deleteAllUpcoming error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Delete failed." });
  }
};
