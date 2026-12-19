import EmailUsage from "../models/EmailUsage.js";
import EmailSettings from "../models/EmailSettings.js";
import logger from "../config/logger.js";

/** Resend counts its quota per UTC day. */
export const utcDay = (d = new Date()) => d.toISOString().slice(0, 10);

/** Count emails Resend accepted, towards the day's and month's quota. */
export const recordEmailUsage = async (count = 1) => {
  if (!count) return;
  try {
    await EmailUsage.updateOne({ day: utcDay() }, { $inc: { count } }, { upsert: true });
  } catch (err) {
    logger.error(`Email usage count failed: ${err.message}`);
  }
};

export const getEmailUsage = async (now = new Date()) => {
  const today = utcDay(now);
  const month = today.slice(0, 7);
  const rows = await EmailUsage.find({ day: { $regex: `^${month}-` } }).lean();
  return {
    today: rows.find((r) => r.day === today)?.count || 0,
    month: rows.reduce((sum, r) => sum + r.count, 0)
  };
};

export const getEmailSettings = async () =>
  EmailSettings.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default" } },
    { upsert: true, returnDocument: "after" }
  ).lean();
