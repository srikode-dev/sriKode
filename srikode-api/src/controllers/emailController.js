import ejs from "ejs";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import resend from "../config/resend.js";
import logger from "../config/logger.js";
import { APP_URL, ADMIN_EMAIL } from "../config/envConfig.js";
import Subscriber from "../models/Subscriber.js";
import EmailJob from "../models/EmailJob.js";
import EmailSettings from "../models/EmailSettings.js";
import { verifyNewsletterToken, preferencesUrl } from "../utils/newsletterToken.js";
import { senderAddress, unescapeHtml, sendNewsletterWelcomeEmail } from "../services/resendService.js";
import { recordEmailUsage } from "../services/emailUsage.js";
import {
  getEmailOverview,
  processEmailOutbox,
  queueAnnouncement,
  renderAnnouncement,
  previewRoundup,
  queueRoundup
} from "../services/emailOutbox.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_URL = (APP_URL || "https://srikode.srikantsahu.in").replace(/\/+$/, "");
const cleanEmail = (v) => String(v || "").trim().toLowerCase();

// ─── Public: subscriber preferences ──────────────────────────────────────────

const stateOf = (sub) =>
  sub?.pendingConfirm && !sub.isActive ? "pending" : !sub || !sub.isActive ? "off" : sub.postEmails === false ? "paused" : "on";

const renderPreferences = async (res, { email, token, valid, sub, notice = "", noticeError = false, status = 200 }) => {
  const html = await ejs.renderFile(path.join(__dirname, "../templates/pages/emailPreferences.ejs"), {
    email,
    token,
    valid,
    state: stateOf(sub),
    notice,
    noticeError,
    siteUrl: SITE_URL
  });
  res.status(status).set("Cache-Control", "no-store").type("html").send(html);
};

const applyChoice = async (email, action) => {
  const now = new Date();
  if (action === "confirm") {
    // Double opt-in: the address owner clicked the link. Welcome email only on the first confirm.
    const before = await Subscriber.findOne({ email }).lean();
    if (!before) return null;
    const sub = await Subscriber.findOneAndUpdate(
      { email },
      {
        $set: { isActive: true, pendingConfirm: false, postEmails: true, confirmedAt: now, subscribedAt: now, unsubscribedAt: null, postEmailsPausedAt: null },
        $unset: { confirmExpiresAt: 1 }
      },
      { returnDocument: "after" }
    );
    if (!before.isActive) await sendNewsletterWelcomeEmail(email);
    logger.info("Newsletter subscription confirmed");
    return sub;
  }
  const changes = {
    pause: { isActive: true, postEmails: false, postEmailsPausedAt: now },
    resume: { isActive: true, postEmails: true, postEmailsPausedAt: null },
    unsubscribe: { isActive: false, unsubscribedAt: now },
    resubscribe: { isActive: true, postEmails: true, pendingConfirm: false, unsubscribedAt: null, postEmailsPausedAt: null, subscribedAt: now },
    decline: { isActive: false, pendingConfirm: false }
  }[action];
  if (!changes) return null;
  const sub = await Subscriber.findOneAndUpdate({ email }, { $set: changes }, { returnDocument: "after" });
  if (sub) logger.info(`Newsletter preference "${action}" for a subscriber`);
  return sub;
};

const NOTICES = {
  pause: "Done. You won't get new-post emails any more, but you're still subscribed for important announcements.",
  resume: "New-post emails are back on.",
  unsubscribe: "You've been unsubscribed. You won't get any more emails from SriKode.",
  resubscribe: "Welcome back! You're subscribed again.",
  confirm: "You're subscribed! Welcome to SriKode. A welcome email is on its way.",
  decline: "No problem. You won't get any emails from SriKode."
};

/** GET /newsletter/preferences?e=&t= : shows the choices (opening a link never changes anything). */
export const showPreferences = async (req, res) => {
  try {
    const email = cleanEmail(req.query.e);
    const token = String(req.query.t || "");
    const valid = verifyNewsletterToken(email, token);
    const sub = valid ? await Subscriber.findOne({ email }).lean() : null;
    return renderPreferences(res, { email, token, valid: valid && !!sub, sub, status: valid && sub ? 200 : 400 });
  } catch (error) {
    logger.error(`showPreferences error: ${error.message}`);
    return res.status(500).send("Something went wrong. Please try again later.");
  }
};

/** POST /newsletter/preferences (form): pause | resume | unsubscribe | resubscribe */
export const updatePreferences = async (req, res) => {
  try {
    const email = cleanEmail(req.body?.e);
    const token = String(req.body?.t || "");
    const action = String(req.body?.action || "");
    if (!verifyNewsletterToken(email, token)) {
      return renderPreferences(res, { email, token, valid: false, status: 400 });
    }
    const sub = await applyChoice(email, action);
    if (!sub) {
      const existing = await Subscriber.findOne({ email }).lean();
      return renderPreferences(res, {
        email, token, valid: !!existing, sub: existing,
        notice: "That didn't work. Please try again.", noticeError: true, status: existing ? 400 : 404
      });
    }
    return renderPreferences(res, { email, token, valid: true, sub, notice: NOTICES[action] });
  } catch (error) {
    logger.error(`updatePreferences error: ${error.message}`);
    return res.status(500).send("Something went wrong. Please try again later.");
  }
};

/**
 * POST /newsletter/one-click?e=&t=&scope=posts|all
 * RFC 8058 one-click unsubscribe, used by the "Unsubscribe" button Gmail / Yahoo show.
 * From a new-post email it only stops post emails; from an announcement it unsubscribes fully.
 */
export const oneClickUnsubscribe = async (req, res) => {
  try {
    const email = cleanEmail(req.query.e);
    if (!verifyNewsletterToken(email, req.query.t)) return res.status(400).send("Invalid link");
    await applyChoice(email, req.query.scope === "all" ? "unsubscribe" : "pause");
    return res.status(200).send("OK");
  } catch (error) {
    logger.error(`oneClickUnsubscribe error: ${error.message}`);
    return res.status(500).send("Error");
  }
};

/** GET /newsletter/unsubscribe : old-style link. Now needs the signed token and opens the preferences page. */
export const legacyUnsubscribe = (req, res) => {
  const email = cleanEmail(req.query.e || req.query.email);
  const token = String(req.query.t || "");
  if (!verifyNewsletterToken(email, token)) {
    return res.status(400).json({ success: false, message: "Please use the link from your SriKode email." });
  }
  return res.redirect(302, `preferences?e=${encodeURIComponent(email)}&t=${token}`);
};

// ─── Admin: outbox ───────────────────────────────────────────────────────────

export const getOverview = async (req, res) => {
  try {
    return res.status(200).json({ success: true, ...(await getEmailOverview()) });
  } catch (error) {
    logger.error(`getOverview error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load the email overview." });
  }
};

export const updateEmailSettings = async (req, res) => {
  try {
    const { postMode, dailyLimit, monthlyLimit, reserve, roundupWeekly, roundupMonthly } = req.body || {};
    const set = {};
    if (roundupWeekly !== undefined) set.roundupWeekly = roundupWeekly === true;
    if (roundupMonthly !== undefined) set.roundupMonthly = roundupMonthly === true;
    if (postMode !== undefined) {
      if (!["instant", "digest", "off"].includes(postMode)) {
        return res.status(400).json({ success: false, message: "Post emails must be instant, digest or off." });
      }
      set.postMode = postMode;
    }
    for (const [key, value, min] of [["dailyLimit", dailyLimit, 1], ["monthlyLimit", monthlyLimit, 1], ["reserve", reserve, 0]]) {
      if (value === undefined) continue;
      const n = Number(value);
      if (!Number.isInteger(n) || n < min || n > 1000000) {
        return res.status(400).json({ success: false, message: `${key} must be a whole number of at least ${min}.` });
      }
      set[key] = n;
    }
    const daily = set.dailyLimit ?? (await EmailSettings.findOne({ key: "default" }).lean())?.dailyLimit ?? 100;
    if ((set.reserve ?? 0) >= daily) {
      return res.status(400).json({ success: false, message: "The reserve must be smaller than the daily limit." });
    }
    if (req.body?.clearPause) set.pausedUntil = null;
    await EmailSettings.updateOne({ key: "default" }, { $set: set }, { upsert: true });
    return res.status(200).json({ success: true, ...(await getEmailOverview()) });
  } catch (error) {
    logger.error(`updateEmailSettings error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't save email settings." });
  }
};

export const listEmailJobs = async (req, res) => {
  try {
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
    const jobs = await EmailJob.find({})
      .select("-recipients -html")
      .populate("blogs", "title slug")
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();
    return res.status(200).json({ success: true, jobs });
  } catch (error) {
    logger.error(`listEmailJobs error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load the outbox." });
  }
};

const readAnnouncement = (body = {}) => {
  const subject = unescapeHtml(String(body.subject || "")).trim();
  const message = unescapeHtml(String(body.message || "")).trim();
  const buttonText = unescapeHtml(String(body.buttonText || "")).trim();
  const buttonUrl = unescapeHtml(String(body.buttonUrl || "")).trim();
  if (!subject || subject.length > 150) return { error: "Add a subject (up to 150 characters)." };
  if (!message || message.length > 20000) return { error: "Write a message (up to 20,000 characters)." };
  if (buttonText && !/^https?:\/\/[^\s]+$/i.test(buttonUrl)) return { error: "The button needs a link starting with https://" };
  if (buttonText.length > 60) return { error: "Keep the button text under 60 characters." };
  return { subject, message, buttonText, buttonUrl: buttonText ? buttonUrl : "" };
};

/** POST /newsletter/admin/email/announcement  { subject, message, buttonText?, buttonUrl?, test? } */
export const sendAnnouncement = async (req, res) => {
  try {
    const fields = readAnnouncement(req.body);
    if (fields.error) return res.status(400).json({ success: false, message: fields.error });

    if (req.body?.test) {
      const to = cleanEmail(req.user?.email || ADMIN_EMAIL);
      if (!to) return res.status(400).json({ success: false, message: "No admin email to send the test to." });
      if (!process.env.RESEND_API_KEY) return res.status(400).json({ success: false, message: "Resend API key is not set." });
      const html = (await renderAnnouncement(fields)).replaceAll("{{PREFS_URL}}", preferencesUrl(to));
      const { error } = await resend.emails.send({ from: senderAddress, to, subject: `[Test] ${fields.subject}`, html });
      if (error) return res.status(502).json({ success: false, message: `Resend: ${error.message}` });
      await recordEmailUsage(1);
      return res.status(200).json({ success: true, message: `Test email sent to ${to}.` });
    }

    const job = await queueAnnouncement({ ...fields, createdBy: req.user?.email || "" });
    const run = await processEmailOutbox().catch((err) => ({ error: err.message }));
    const fresh = await EmailJob.findById(job._id).select("-recipients -html").lean();
    return res.status(201).json({ success: true, job: fresh, run });
  } catch (error) {
    logger.error(`sendAnnouncement error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't queue the announcement." });
  }
};

const readRoundup = (src = {}) => {
  const period = src.period === "month" ? "month" : src.period === "week" ? "week" : null;
  const intro = unescapeHtml(String(src.intro || "")).trim();
  if (!period) return { error: "Pick a weekly or monthly digest." };
  if (intro.length > 600) return { error: "Keep the opening note under 600 characters." };
  return { period, intro, calendarMonth: period === "month" && (src.calendarMonth === true || src.calendarMonth === "1") };
};

/** GET /newsletter/admin/email/roundup/preview?period=week|month&calendarMonth=1&intro=... */
export const roundupPreview = async (req, res) => {
  try {
    const fields = readRoundup(req.query);
    if (fields.error) return res.status(400).json({ success: false, message: fields.error });
    const p = await previewRoundup(fields);
    return res.status(200).json({
      success: true,
      rangeLabel: p.rangeLabel,
      from: p.from,
      to: p.to,
      count: p.count,
      subject: p.subject || "",
      html: p.html ? p.html.replaceAll("{{PREFS_URL}}", "#") : "",
      posts: (p.posts || []).map(({ title, url, category, readingTime }) => ({ title, url, category, readingTime }))
    });
  } catch (error) {
    logger.error(`roundupPreview error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't build the digest preview." });
  }
};

/** POST /newsletter/admin/email/roundup  { period, intro?, calendarMonth?, test? } */
export const sendRoundup = async (req, res) => {
  try {
    const fields = readRoundup(req.body);
    if (fields.error) return res.status(400).json({ success: false, message: fields.error });

    if (req.body?.test) {
      const to = cleanEmail(req.user?.email || ADMIN_EMAIL);
      if (!to) return res.status(400).json({ success: false, message: "No admin email to send the test to." });
      if (!process.env.RESEND_API_KEY) return res.status(400).json({ success: false, message: "Resend API key is not set." });
      const p = await previewRoundup(fields);
      if (!p.html) return res.status(400).json({ success: false, message: "No posts went live in this period, so there's nothing to send." });
      const html = p.html.replaceAll("{{PREFS_URL}}", preferencesUrl(to));
      const { error } = await resend.emails.send({ from: senderAddress, to, subject: `[Test] ${p.subject}`, html });
      if (error) return res.status(502).json({ success: false, message: `Resend: ${error.message}` });
      await recordEmailUsage(1);
      return res.status(200).json({ success: true, message: `Test email sent to ${to}.` });
    }

    const { job, error } = await queueRoundup({ ...fields, createdBy: req.user?.email || "" });
    if (error) return res.status(400).json({ success: false, message: error });
    const run = await processEmailOutbox().catch((err) => ({ error: err.message }));
    const fresh = await EmailJob.findById(job._id).select("-recipients -html").lean();
    return res.status(201).json({ success: true, job: fresh, run });
  } catch (error) {
    logger.error(`sendRoundup error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't queue the digest." });
  }
};

export const runOutbox = async (req, res) => {
  try {
    const run = await processEmailOutbox();
    return res.status(200).json({ success: true, run, ...(await getEmailOverview()) });
  } catch (error) {
    logger.error(`runOutbox error: ${error.message}`);
    return res.status(500).json({ success: false, message: "The outbox run failed." });
  }
};

export const retryEmailJob = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid id" });
    const job = await EmailJob.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["failed", "cancelled"] } },
      { $set: { status: "queued", attempts: 0, lastError: "", finishedAt: null } },
      { returnDocument: "after" }
    ).select("-recipients -html");
    if (!job) return res.status(404).json({ success: false, message: "Only failed or cancelled mailings can be retried." });
    const run = await processEmailOutbox().catch((err) => ({ error: err.message }));
    return res.status(200).json({ success: true, run });
  } catch (error) {
    logger.error(`retryEmailJob error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't retry this mailing." });
  }
};

export const cancelEmailJob = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid id" });
    const job = await EmailJob.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["queued", "sending"] } },
      { $set: { status: "cancelled", finishedAt: new Date() } },
      { returnDocument: "after" }
    ).select("-recipients -html").lean();
    if (!job) return res.status(404).json({ success: false, message: "Only mailings still waiting can be cancelled." });
    return res.status(200).json({ success: true, job });
  } catch (error) {
    logger.error(`cancelEmailJob error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't cancel this mailing." });
  }
};

/** PATCH /newsletter/admin/subscribers/:id  { postEmails?, isActive? } */
export const updateSubscriberAdmin = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid id" });
    const set = {};
    if (typeof req.body?.postEmails === "boolean") {
      set.postEmails = req.body.postEmails;
      set.postEmailsPausedAt = req.body.postEmails ? null : new Date();
    }
    if (typeof req.body?.isActive === "boolean") {
      set.isActive = req.body.isActive;
      set.unsubscribedAt = req.body.isActive ? null : new Date();
    }
    if (!Object.keys(set).length) return res.status(400).json({ success: false, message: "Nothing to change." });
    const subscriber = await Subscriber.findByIdAndUpdate(req.params.id, { $set: set }, { returnDocument: "after" }).lean();
    if (!subscriber) return res.status(404).json({ success: false, message: "Subscriber not found" });
    return res.status(200).json({ success: true, subscriber });
  } catch (error) {
    logger.error(`updateSubscriberAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't update the subscriber." });
  }
};

