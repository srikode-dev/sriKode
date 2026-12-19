import axiosInstance from "../api/axiosInstance.js";

// Publishing slots: named daily times in IST (e.g. Morning 10:00, Evening 16:00).
// Each slot is its own queue, so a Morning and an Evening post can go out on the same day.

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const apiError = (err, fallback) => new Error(err.response?.data?.message || err.message || fallback, { cause: err });

export const slotsApi = {
  get: async () => {
    try {
      return (await axiosInstance.get("/blogs/admin/schedule-slots")).data.slots;
    } catch (err) {
      throw apiError(err, "Couldn't load publishing slots");
    }
  },
  /** Resolves to { slots, moved } */
  save: async (slots, { moveQueued = false } = {}) => {
    try {
      return (await axiosInstance.put("/blogs/admin/schedule-slots", { slots, moveQueued })).data;
    } catch (err) {
      throw apiError(err, "Couldn't save publishing slots");
    }
  },
};

export const FREQUENCIES = [
  { id: "daily", label: "Every day" },
  { id: "alternate", label: "Every 2 days" },
  { id: "weekdays", label: "Weekdays (Mon–Fri)" },
];

/** "YYYY-MM-DD" in India */
export const istDate = (value) => new Date(new Date(value).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
/** "HH:mm" in India */
export const istTime = (value) => new Date(new Date(value).getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
/** ISO string for a day + slot time in IST */
export const slotIso = (dateStr, time) => new Date(`${dateStr}T${time}:00+05:30`).toISOString();
/** "16:00" -> "4:00 PM" */
export const timeLabel = (time) => {
  const [h, m] = time.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
export const addDaysStr = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};
const isWeekday = (dateStr) => {
  const day = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return day >= 1 && day <= 5;
};

/** When a not-yet-live post is due (scheduled or paused), else null */
export const queuedAt = (blog) => (!blog.isPublished && (blog.scheduledAt || blog.pausedScheduleAt)) || null;

/** Days that already have a queued post in this slot (same IST time) */
export const usedDays = (blogs, time, { excludeId } = {}) =>
  new Set(
    blogs
      .filter((b) => b._id !== excludeId)
      .map(queuedAt)
      .filter((at) => at && istTime(at) === time)
      .map(istDate)
  );

/** Today if the slot time is still ahead, otherwise tomorrow (IST) */
export const firstFutureDay = (time) => {
  const today = istDate(new Date());
  return new Date(slotIso(today, time)) > new Date() ? today : addDaysStr(today, 1);
};

/** Where a new batch in this slot should start: after the slot's last post, or the first future day when filling gaps */
export const suggestSlotStart = (blogs, slot, { fillGaps = false } = {}) => {
  const first = firstFutureDay(slot.time);
  if (fillGaps) return first;
  const last = [...usedDays(blogs, slot.time)].sort().pop();
  const afterLast = last ? addDaysStr(last, 1) : first;
  return afterLast > first ? afterLast : first;
};

/** First free day for one post in this slot (fills gaps) */
export const nextFreeDay = (blogs, slot, { excludeId } = {}) => {
  const used = usedDays(blogs, slot.time, { excludeId });
  let day = firstFutureDay(slot.time);
  while (used.has(day)) day = addDaysStr(day, 1);
  return day;
};

/**
 * Picks `count` days from `start`, skipping days in `used` and honouring the frequency.
 * "alternate" keeps one free day between posts of this batch; "weekdays" skips Saturday and Sunday.
 */
export const planDays = ({ start, count, used, frequency = "daily" }) => {
  const taken = new Set(used);
  const days = [];
  let day = start;
  for (let guard = 0; days.length < count && guard < 5000; guard++) {
    if (taken.has(day) || (frequency === "weekdays" && !isWeekday(day))) {
      day = addDaysStr(day, 1);
      continue;
    }
    days.push(day);
    taken.add(day);
    day = addDaysStr(day, frequency === "alternate" ? 2 : 1);
  }
  return days;
};
