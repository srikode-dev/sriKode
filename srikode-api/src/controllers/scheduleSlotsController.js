import Blog from "../models/Blog.js";
import ScheduleSettings from "../models/ScheduleSettings.js";
import logger from "../config/logger.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const istTime = (date) => new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
const withTime = (date, time) => {
  const day = new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  return new Date(`${day}T${time}:00+05:30`);
};

const loadSettings = async () =>
  (await ScheduleSettings.findOne({ key: "default" })) || (await ScheduleSettings.create({ key: "default" }));

export const getScheduleSlots = async (req, res) => {
  try {
    const settings = await loadSettings();
    return res.json({ success: true, slots: settings.slots });
  } catch (error) {
    logger.error(`getScheduleSlots error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load publishing slots." });
  }
};

/**
 * Body: { slots: [{ id?, name, time: "HH:mm" }], moveQueued?: boolean }
 * With moveQueued, posts queued at a slot's old time move to its new time (same day).
 */
export const saveScheduleSlots = async (req, res) => {
  try {
    const input = Array.isArray(req.body?.slots) ? req.body.slots : [];
    if (!input.length) return res.status(400).json({ success: false, message: "Keep at least one slot." });
    if (input.length > 8) return res.status(400).json({ success: false, message: "Up to 8 slots." });

    const slots = input.map((s, i) => ({
      id: String(s.id || "").trim() || `slot-${Date.now().toString(36)}-${i}`,
      name: String(s.name || "").trim().slice(0, 40),
      time: String(s.time || "").trim()
    }));
    if (slots.some((s) => !s.name)) return res.status(400).json({ success: false, message: "Every slot needs a name." });
    if (slots.some((s) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time))) {
      return res.status(400).json({ success: false, message: "Times must look like 10:00 or 16:30." });
    }
    if (new Set(slots.map((s) => s.time)).size !== slots.length) {
      return res.status(400).json({ success: false, message: "Two slots can't share the same time." });
    }

    const settings = await loadSettings();
    let moved = 0;
    if (req.body?.moveQueued) {
      // old time -> new time for every re-timed slot, decided from the times before this save
      const retimed = new Map();
      for (const slot of slots) {
        const before = settings.slots.find((s) => s.id === slot.id);
        if (before && before.time !== slot.time) retimed.set(before.time, slot.time);
      }
      if (retimed.size) {
        const queued = await Blog.find({
          isPublished: false,
          $or: [{ scheduledAt: { $gt: new Date() } }, { pausedScheduleAt: { $ne: null } }]
        }).select("scheduledAt pausedScheduleAt");
        for (const blog of queued) {
          const field = blog.scheduledAt ? "scheduledAt" : "pausedScheduleAt";
          const newTime = retimed.get(istTime(blog[field]));
          if (!newTime) continue;
          const next = withTime(blog[field], newTime);
          if (field === "scheduledAt" && next <= new Date()) continue; // never move a post into the past
          await Blog.updateOne({ _id: blog._id }, { $set: { [field]: next } });
          moved += 1;
        }
      }
    }

    settings.slots = slots;
    await settings.save();
    logger.info(`Publishing slots saved: ${slots.map((s) => `${s.name} ${s.time}`).join(", ")}${moved ? ` (${moved} queued post(s) moved)` : ""}`);
    return res.json({ success: true, slots: settings.slots, moved });
  } catch (error) {
    logger.error(`saveScheduleSlots error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't save publishing slots." });
  }
};
