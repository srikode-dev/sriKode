import resend from "../config/resend.js";
import logger from "../config/logger.js";
import { APP_URL } from "../config/envConfig.js";
import Blog from "../models/Blog.js";
import Subscriber from "../models/Subscriber.js";
import EmailJob from "../models/EmailJob.js";
import EmailSettings from "../models/EmailSettings.js";
import { renderTemplate, senderAddress, unescapeHtml } from "./resendService.js";
import { recordEmailUsage, getEmailUsage, getEmailSettings } from "./emailUsage.js";
import { preferencesUrl, oneClickUrl } from "../utils/newsletterToken.js";
import { jpegUrl } from "./social/captions.js";

/**
 * Email outbox.
 *  - New-post emails (one per post, or one daily digest), weekly/monthly roundups and announcements
 *    are queued as EmailJobs.
 *  - processEmailOutbox() sends them in batches of up to 100 (Resend's batch limit), and never
 *    more in a day/month than the plan allows. Whatever doesn't fit waits for the next run.
 *  - Runs: right after something is queued, on the daily cron, and every 5 minutes on a local server.
 */

const BATCH_SIZE = 100;
// Digests go out with the daily cron run (vercel.json "35 4 * * *" = 10:05 IST)
export const DIGEST_TIME_IST = "10:05";
const SITE_URL = (APP_URL || "https://srikode.srikantsahu.in").replace(/\/+$/, "");

const POST_AUDIENCE = { isActive: true, postEmails: { $ne: false } };
const ALL_AUDIENCE = { isActive: true };
const audienceFor = (kind) => (kind === "announcement" ? ALL_AUDIENCE : POST_AUDIENCE);

const istDate = (d) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);
const istAt = (date, time) => new Date(`${date}T${time}:00+05:30`);
const DAY_MS = 24 * 3600 * 1000;

export const nextDigestAt = (now = new Date()) => {
  const today = istAt(istDate(now), DIGEST_TIME_IST);
  return now < today ? today : new Date(today.getTime() + DAY_MS);
};

const postCard = (blog) => ({
  title: unescapeHtml(blog.title || "").trim(),
  excerpt: (() => {
    const text = unescapeHtml(blog.excerpt || "").trim();
    return text.length > 220 ? `${text.slice(0, 217).trimEnd()}…` : text;
  })(),
  url: `${SITE_URL}/blog/${blog.slug}`,
  image: blog.coverImage ? jpegUrl(blog.coverImage, 1120) : ""
});

/** Plain-text announcement -> paragraphs of lines (escaped by the template). */
const toParagraphs = (message) =>
  String(message || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.split("\n").map((l) => l.trimEnd()))
    .filter((lines) => lines.some((l) => l.trim()));

export const renderAnnouncement = ({ subject, message, buttonText, buttonUrl }) =>
  renderTemplate("announcementEmail", {
    subject,
    paragraphs: toParagraphs(message),
    buttonText: buttonText || "",
    buttonUrl: buttonUrl || ""
  });

const messageFor = (email, job) => {
  const scope = job.kind === "announcement" ? "all" : "posts";
  return {
    from: senderAddress,
    to: email,
    subject: job.subject,
    html: job.html.replaceAll("{{PREFS_URL}}", preferencesUrl(email)),
    headers: {
      "List-Unsubscribe": `<${oneClickUrl(email, scope)}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click"
    }
  };
};

// ─── Queueing ────────────────────────────────────────────────────────────────

/**
 * Queue the subscriber email for a post that just went live.
 * Instant mode: one email for this post. Digest mode: added to the next daily digest.
 * A post is only ever emailed once, even if it is unpublished and published again.
 */
export const queuePostEmail = async (blogId) => {
  try {
    const settings = await getEmailSettings();
    if (settings.postMode === "off") return null;
    if (await EmailJob.exists({ blogs: blogId })) return null;

    if (settings.postMode === "instant") {
      return await EmailJob.create({ kind: "post", dedupeKey: `post:${blogId}`, blogs: [blogId] });
    }

    // Digest: join the next digest that hasn't started sending yet
    let at = nextDigestAt();
    for (let tries = 0; tries < 3; tries++) {
      try {
        return await EmailJob.findOneAndUpdate(
          { dedupeKey: `digest:${istDate(at)}`, status: "queued" },
          { $addToSet: { blogs: blogId }, $setOnInsert: { kind: "digest", sendAfter: at } },
          { upsert: true, returnDocument: "after" }
        );
      } catch (err) {
        if (err.code !== 11000) throw err;
        at = new Date(at.getTime() + DAY_MS); // that day's digest is already going out
      }
    }
    return null;
  } catch (err) {
    if (err.code === 11000) return null; // queued by another instance at the same moment
    logger.error(`Queue post email failed: ${err.message}`);
    return null;
  }
};

// ─── Weekly / monthly roundups ───────────────────────────────────────────────

const IST_MS = 330 * 60000;
const fmtIst = (d, opts) => d.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...opts });
const istParts = (d) => {
  const t = new Date(d.getTime() + IST_MS);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth(), date: t.getUTCDate(), weekday: t.getUTCDay() };
};

/**
 * The period a roundup covers. Weekly: the last 7 days. Monthly: the last 30 days, or with
 * calendarMonth the whole previous month (used by the automatic run on the 1st).
 */
export const roundupRange = (period, now = new Date(), { calendarMonth = false } = {}) => {
  if (period === "month" && calendarMonth) {
    const { year, month } = istParts(now);
    return { from: new Date(Date.UTC(year, month - 1, 1) - IST_MS), to: new Date(Date.UTC(year, month, 1) - IST_MS) };
  }
  return { from: new Date(now.getTime() - (period === "month" ? 30 : 7) * DAY_MS), to: now };
};

const roundupLabel = ({ from, to, calendarMonth }) =>
  calendarMonth
    ? fmtIst(from, { month: "long", year: "numeric" })
    : `${fmtIst(from, { day: "numeric", month: "short" })} – ${fmtIst(new Date(to.getTime() - 1), { day: "numeric", month: "short", year: "numeric" })}`;

const roundupPosts = (filter) =>
  Blog.find({ isPublished: true, ...filter })
    .select("title slug excerpt coverImage category readingTime viewCount createdAt")
    .sort({ createdAt: -1 })
    .lean();

/** Renders a roundup email. {{PREFS_URL}} is left in for the outbox to fill per person. */
export const buildRoundup = async ({ period, from, to, calendarMonth = false, intro = "", blogs }) => {
  if (!blogs.length) return null;
  // Lead with the most read post of the period, then the rest newest first
  const lead = blogs.reduce((best, b) => ((b.viewCount || 0) > (best.viewCount || 0) ? b : best), blogs[0]);
  const ordered = [lead, ...blogs.filter((b) => b !== lead)];
  const posts = ordered.map((b) => {
    const card = postCard(b);
    return {
      ...card,
      category: unescapeHtml(b.category || ""),
      readingTime: b.readingTime || "",
      shortExcerpt: card.excerpt.length > 140 ? `${card.excerpt.slice(0, 137).trimEnd()}…` : card.excerpt
    };
  });
  const weekly = period === "week";
  const rangeLabel = roundupLabel({ from, to, calendarMonth });
  const subject = weekly
    ? `Your week on SriKode: ${posts.length} new ${posts.length === 1 ? "post" : "posts"}`
    : `SriKode monthly digest: ${calendarMonth ? rangeLabel : `${posts.length} new ${posts.length === 1 ? "post" : "posts"}`}`;
  const html = await renderTemplate("roundupEmail", {
    subject,
    posts,
    siteUrl: SITE_URL,
    kindLabel: weekly ? "Weekly digest" : "Monthly digest",
    heading: weekly ? "This week on SriKode" : calendarMonth ? `${fmtIst(from, { month: "long" })} on SriKode` : "This month on SriKode",
    rangeLabel,
    intro:
      intro ||
      (weekly
        ? "Here's everything that went live on SriKode this week, in one place. Pick one with your coffee."
        : "Here's a look back at everything published on SriKode this month, in case you missed any."),
    preview: posts.slice(0, 3).map((p) => p.title).join(" · ")
  });
  return { subject, html, posts, rangeLabel };
};

/** Builds a roundup for a period right now (for the admin preview). */
export const previewRoundup = async ({ period, intro, calendarMonth = false, now = new Date() }) => {
  const { from, to } = roundupRange(period, now, { calendarMonth });
  const blogs = await roundupPosts({ createdAt: { $gte: from, $lt: to } });
  const built = await buildRoundup({ period, from, to, calendarMonth, intro, blogs });
  return { from, to, rangeLabel: roundupLabel({ from, to, calendarMonth }), count: blogs.length, ...(built || {}) };
};

/**
 * Queues a roundup for everyone who gets post emails.
 * auto: the scheduled run, at most once per period and day. Returns { job } or { error }.
 */
export const queueRoundup = async ({ period, intro = "", calendarMonth = false, createdBy = "", auto = false, now = new Date() }) => {
  const { from, to } = roundupRange(period, now, { calendarMonth });
  const blogs = await roundupPosts({ createdAt: { $gte: from, $lt: to } });
  if (!blogs.length) return { error: "No posts went live in this period, so there's nothing to send." };
  if (!auto) {
    // Guard against a double click: the same roundup queued minutes ago
    const recent = await EmailJob.exists({ kind: "roundup", period, createdAt: { $gt: new Date(now.getTime() - 10 * 60000) } });
    if (recent) return { error: "This digest was queued a few minutes ago. Check the outbox below." };
  }
  try {
    const job = await EmailJob.create({
      kind: "roundup",
      period,
      calendarMonth,
      rangeFrom: from,
      rangeTo: to,
      roundupBlogs: blogs.map((b) => b._id),
      intro,
      subject: period === "week" ? "Weekly digest" : "Monthly digest",
      createdBy: auto ? "automatic" : createdBy,
      dedupeKey: auto ? `roundup:${period}:${istDate(now)}` : undefined
    });
    return { job };
  } catch (err) {
    if (err.code === 11000) return { error: "Already queued today." };
    throw err;
  }
};

/** Daily cron: queue the automatic weekly roundup on Mondays and the monthly one on the 1st (IST). */
export const queueDueRoundups = async (now = new Date()) => {
  const settings = await getEmailSettings();
  const { weekday, date } = istParts(now);
  const out = {};
  if (settings.roundupWeekly === true && weekday === 1) {
    const r = await queueRoundup({ period: "week", auto: true, now });
    out.weekly = r.job ? "queued" : r.error;
  }
  if (settings.roundupMonthly === true && date === 1) {
    const r = await queueRoundup({ period: "month", calendarMonth: true, auto: true, now });
    out.monthly = r.job ? "queued" : r.error;
  }
  return out;
};

/** Next automatic send times, for the admin page. */
const nextRoundupDates = (now = new Date()) => {
  const { year, month, date, weekday } = istParts(now);
  const sendTime = (y, m, d) => istAt(new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10), DIGEST_TIME_IST);
  let week = sendTime(year, month, date + ((8 - weekday) % 7));
  if (week <= now) week = new Date(week.getTime() + 7 * DAY_MS);
  let monthAt = sendTime(year, month, 1);
  if (monthAt <= now) monthAt = sendTime(year, month + 1, 1);
  return { week, month: monthAt };
};

export const queueAnnouncement = ({ subject, message, buttonText, buttonUrl, createdBy }) =>
  EmailJob.create({ kind: "announcement", subject, message, buttonText, buttonUrl, createdBy });

/** Queue the post email and try sending straight away (errors are logged, never thrown). */
export const emailSubscribersAboutPost = async (blogId) => {
  const job = await queuePostEmail(blogId);
  if (job && job.sendAfter <= new Date()) {
    await processEmailOutbox().catch((err) => logger.error(`Email outbox run failed: ${err.message}`));
  }
};

// ─── Sending ─────────────────────────────────────────────────────────────────

/** Builds the email and freezes the recipient list when a job starts sending. */
const prepareJob = async (job) => {
  if (job.kind === "announcement") {
    job.html = await renderAnnouncement(job);
  } else if (job.kind === "roundup") {
    const blogs = await roundupPosts({ _id: { $in: job.roundupBlogs } });
    const built = await buildRoundup({
      period: job.period,
      from: job.rangeFrom,
      to: job.rangeTo,
      calendarMonth: job.calendarMonth,
      intro: job.intro,
      blogs
    });
    if (!built) {
      job.status = "cancelled";
      job.lastError = "None of its posts are live any more.";
      job.finishedAt = new Date();
      await job.save();
      return false;
    }
    job.subject = built.subject;
    job.html = built.html;
  } else {
    const blogs = await Blog.find({ _id: { $in: job.blogs }, isPublished: true })
      .select("title slug excerpt coverImage createdAt")
      .sort({ createdAt: 1 })
      .lean();
    if (!blogs.length) {
      job.status = "cancelled";
      job.lastError = "The post is no longer live.";
      job.finishedAt = new Date();
      await job.save();
      return false;
    }
    const posts = blogs.map(postCard);
    if (job.kind === "post") {
      job.subject = `✨ New Blog Post: ${posts[0].title}`;
      job.html = await renderTemplate("newBlogNotificationEmail", { post: posts[0] });
    } else {
      job.subject = posts.length === 1
        ? `✨ New on SriKode: ${posts[0].title}`
        : `✨ ${posts.length} new posts on SriKode: ${posts[0].title} and more`;
      job.html = await renderTemplate("digestEmail", { posts });
    }
  }
  const people = await Subscriber.find(audienceFor(job.kind)).select("email").sort({ createdAt: 1 }).lean();
  job.recipients = people.map((p) => ({ email: p.email }));
  job.total = people.length;
  job.status = "sending";
  job.startedAt = new Date();
  if (!people.length) {
    job.status = "done";
    job.finishedAt = new Date();
  }
  await job.save();
  return job.status === "sending";
};

const nextUtcMidnight = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
const nextUtcMonth = (now) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

const tally = (job) => {
  job.sent = job.recipients.filter((r) => r.status === "sent").length;
  job.skipped = job.recipients.filter((r) => r.status === "skipped").length;
  job.failed = job.recipients.filter((r) => r.status === "failed").length;
};

/** How many emails the outbox may still send today (keeping the reserve free). */
export const outboxBudget = (settings, usage) =>
  Math.max(0, Math.min(settings.dailyLimit - settings.reserve - usage.today, settings.monthlyLimit - usage.month));

export const processEmailOutbox = async ({ timeBudgetMs = 25000 } = {}) => {
  if (!process.env.RESEND_API_KEY) return { sent: 0, skipped: "Resend API key is not set" };

  const now = new Date();
  await getEmailSettings(); // make sure the settings document exists
  const settings = await EmailSettings.findOneAndUpdate(
    { key: "default", $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }] },
    { $set: { lockedUntil: new Date(now.getTime() + 3 * 60000) } },
    { returnDocument: "after" }
  ).lean();
  if (!settings) return { sent: 0, skipped: "Another outbox run is in progress" };

  const result = { sent: 0, jobsDone: 0 };
  try {
    if (settings.pausedUntil && settings.pausedUntil > now) {
      return { ...result, skipped: "Resend quota reached", resumesAt: settings.pausedUntil };
    }
    let budget = outboxBudget(settings, await getEmailUsage(now));
    const started = Date.now();
    const jobs = await EmailJob.find({ status: { $in: ["queued", "sending"] }, sendAfter: { $lte: now } }).sort({ createdAt: 1 });

    for (const job of jobs) {
      if (budget <= 0 || Date.now() - started > timeBudgetMs) break;
      if (!job.recipients) {
        if (!(await prepareJob(job))) {
          if (job.status === "done") result.jobsDone++;
          continue;
        }
      }

      let stop = false;
      while (budget > 0 && Date.now() - started < timeBudgetMs) {
        const chunk = job.recipients.filter((r) => r.status === "pending").slice(0, Math.min(BATCH_SIZE, budget));
        if (!chunk.length) break;

        // People who paused or unsubscribed since the job started are skipped
        const stillIn = new Set(
          (await Subscriber.find({ ...audienceFor(job.kind), email: { $in: chunk.map((r) => r.email) } }).select("email").lean())
            .map((s) => s.email)
        );
        for (const r of chunk) if (!stillIn.has(r.email)) r.status = "skipped";
        const toSend = chunk.filter((r) => r.status === "pending");

        if (toSend.length) {
          let error;
          try {
            ({ error } = await resend.batch.send(toSend.map((r) => messageFor(r.email, job))));
          } catch (err) {
            error = { name: "network_error", message: err.message };
          }

          if (error) {
            const name = String(error.name || "");
            job.attempts += 1;
            job.lastError = error.message || name || "Resend refused the batch";
            if (/daily_quota|monthly_quota/.test(name) || /quota/i.test(job.lastError)) {
              const until = /monthly/.test(name) ? nextUtcMonth(now) : nextUtcMidnight(now);
              await EmailSettings.updateOne({ key: "default" }, { $set: { pausedUntil: until } });
              result.pausedUntil = until;
            } else if (!/rate_limit|network_error/.test(name) && job.attempts >= 3) {
              job.status = "failed";
              job.finishedAt = new Date();
            }
            logger.error(`Email outbox: ${job.kind} job ${job._id} batch failed: ${job.lastError}`);
            tally(job);
            await job.save();
            stop = true;
            break;
          }

          const sentAt = new Date();
          for (const r of toSend) {
            r.status = "sent";
            r.sentAt = sentAt;
          }
          budget -= toSend.length;
          result.sent += toSend.length;
          job.attempts = 0;
          job.lastError = "";
          await recordEmailUsage(toSend.length);
        }
        tally(job);
        await job.save();
      }
      if (stop) break;

      if (!job.recipients.some((r) => r.status === "pending")) {
        job.status = "done";
        job.finishedAt = new Date();
        tally(job);
        await job.save();
        result.jobsDone++;
        logger.info(`Email outbox: ${job.kind} "${job.subject}" sent to ${job.sent} subscriber(s)`);
      }
    }
    result.budgetLeft = budget;
    return result;
  } finally {
    await EmailSettings.updateOne({ key: "default" }, { $set: { lockedUntil: null } });
  }
};

// ─── Admin helpers ───────────────────────────────────────────────────────────

export const getEmailOverview = async () => {
  const [settings, usage] = await Promise.all([getEmailSettings(), getEmailUsage()]);
  const [total, active, postEmails, open, pending] = await Promise.all([
    Subscriber.countDocuments({}),
    Subscriber.countDocuments(ALL_AUDIENCE),
    Subscriber.countDocuments(POST_AUDIENCE),
    EmailJob.find({ status: { $in: ["queued", "sending"] } }).select("kind recipients.status total sendAfter").lean(),
    Subscriber.countDocuments({ isActive: false, pendingConfirm: true })
  ]);
  const waiting = open.reduce((sum, job) => {
    if (!job.recipients) return sum + (job.kind === "announcement" ? active : postEmails);
    return sum + job.recipients.filter((r) => r.status === "pending").length;
  }, 0);
  const paused = settings.pausedUntil && settings.pausedUntil > new Date() ? settings.pausedUntil : null;
  return {
    settings: {
      postMode: settings.postMode,
      dailyLimit: settings.dailyLimit,
      monthlyLimit: settings.monthlyLimit,
      reserve: settings.reserve,
      pausedUntil: paused,
      roundupWeekly: settings.roundupWeekly === true,
      roundupMonthly: settings.roundupMonthly === true
    },
    nextRoundups: nextRoundupDates(),
    usage,
    budgetToday: paused ? 0 : outboxBudget(settings, usage),
    subscribers: { total, active, postEmails, postEmailsOff: active - postEmails, pending, unsubscribed: total - active - pending },
    queue: { jobs: open.length, waitingEmails: waiting },
    nextDigestAt: nextDigestAt(),
    digestTime: DIGEST_TIME_IST
  };
};
