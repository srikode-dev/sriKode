import Blog from "../../models/Blog.js";
import SocialAccount from "../../models/SocialAccount.js";
import SocialPost from "../../models/SocialPost.js";
import logger from "../../config/logger.js";
import { sealSecret, openSecret } from "../../utils/secretBox.js";
import { PlatformError } from "./platformError.js";
import { captionFor, SITE_URL } from "./captions.js";
import { testTelegram, postTelegram } from "./telegram.js";
import { testBluesky, postBluesky } from "./bluesky.js";
import { testFacebook, postFacebook } from "./facebook.js";
import { testLinkedIn, postLinkedIn } from "./linkedin.js";

export const PLATFORMS = {
  linkedin: { label: "LinkedIn Page", fields: ["accessToken", "organizationId"], test: testLinkedIn, post: postLinkedIn, tokenDays: 60 },
  facebook: { label: "Facebook Page", fields: ["pageId", "pageToken"], test: testFacebook, post: postFacebook },
  telegram: { label: "Telegram", fields: ["botToken", "chatId"], test: testTelegram, post: postTelegram },
  bluesky: { label: "Bluesky", fields: ["identifier", "appPassword", "service"], test: testBluesky, post: postBluesky }
};

const MAX_ATTEMPTS = 3;
const BLOG_FIELDS = "title slug excerpt tags coverImage socialCaption skipSocial isPublished";

/** What the admin sees for each platform (never the secrets). */
export const describeAccounts = async () => {
  const docs = await SocialAccount.find().lean();
  return Object.entries(PLATFORMS).map(([platform, meta]) => {
    const d = docs.find((x) => x.platform === platform) || {};
    return {
      platform,
      label: meta.label,
      connected: Boolean(d.secret),
      enabled: Boolean(d.secret && d.enabled),
      accountName: d.accountName || "",
      publicInfo: d.publicInfo || {},
      connectedAt: d.connectedAt || null,
      expiresAt: d.expiresAt || null,
      lastTestedAt: d.lastTestedAt || null,
      lastError: d.lastError || ""
    };
  });
};

const cleanCreds = (platform, input = {}) =>
  Object.fromEntries(PLATFORMS[platform].fields.map((f) => [f, typeof input[f] === "string" ? input[f].trim() : ""]).filter(([, v]) => v));

/** Checks the credentials with the platform, then stores them encrypted and switches the platform on. */
export const connectAccount = async (platform, input) => {
  const meta = PLATFORMS[platform];
  const creds = cleanCreds(platform, input);
  const info = await meta.test(creds);
  await SocialAccount.findOneAndUpdate(
    { platform },
    {
      $set: {
        secret: sealSecret(creds),
        enabled: true,
        accountName: info.accountName,
        publicInfo: info.publicInfo,
        connectedAt: new Date(),
        lastTestedAt: new Date(),
        lastError: "",
        expiresAt: meta.tokenDays ? new Date(Date.now() + meta.tokenDays * 864e5) : null
      }
    },
    { upsert: true }
  );
  logger.info(`Social account connected: ${platform} (${info.accountName})`);
};

const loadCreds = (doc) => {
  try {
    return openSecret(doc.secret);
  } catch {
    throw new PlatformError("Saved token can't be read (the server key changed). Connect this platform again.", { permanent: true });
  }
};

export const testAccount = async (platform) => {
  const doc = await SocialAccount.findOne({ platform });
  if (!doc?.secret) throw new PlatformError(`${PLATFORMS[platform].label} is not connected.`, { permanent: true });
  try {
    const info = await PLATFORMS[platform].test(loadCreds(doc));
    Object.assign(doc, { accountName: info.accountName, publicInfo: info.publicInfo, lastTestedAt: new Date(), lastError: "" });
    await doc.save();
  } catch (err) {
    doc.lastError = err.message;
    doc.lastTestedAt = new Date();
    await doc.save();
    throw err;
  }
};

/**
 * Queues one share per switched-on platform for a blog that just went live.
 * Safe to call more than once: the unique index means a blog is never queued twice for a platform.
 */
export const queueSocialShares = async (blogId, trigger = "publish", { processNow = true } = {}) => {
  try {
    const blog = await Blog.findById(blogId).select(BLOG_FIELDS).lean();
    if (!blog || !blog.isPublished || blog.skipSocial) return 0;
    const accounts = await SocialAccount.find({ enabled: true, secret: { $ne: "" } }).select("platform").lean();
    if (!accounts.length) return 0;
    const docs = accounts.map((a) => ({ blog: blog._id, title: blog.title, slug: blog.slug, platform: a.platform, trigger }));
    let queued = 0;
    try {
      queued = (await SocialPost.insertMany(docs, { ordered: false })).length;
    } catch (err) {
      queued = err.insertedDocs?.length || 0; // duplicates = already queued/posted, which is fine
      if (err.code !== 11000 && !err.writeErrors) throw err;
    }
    if (queued) logger.info(`Social: queued ${queued} share(s) for "${blog.slug}"`);
    // Not awaited: on Vercel the publish cron finishes anything this run doesn't
    if (queued && processNow) processPendingShares().catch((e) => logger.error(`Social processing error: ${e.message}`));
    return queued;
  } catch (err) {
    logger.error(`queueSocialShares error: ${err.message}`);
    return 0;
  }
};

const claimNext = (now, onlyIds) =>
  SocialPost.findOneAndUpdate(
    {
      ...(onlyIds ? { _id: { $in: onlyIds } } : {}),
      status: { $in: ["pending", "failed"] },
      attempts: { $lt: MAX_ATTEMPTS },
      nextAttemptAt: { $lte: now }
    },
    { $set: { status: "posting", lockedUntil: new Date(now.getTime() + 3 * 60 * 1000) }, $inc: { attempts: 1 } },
    { sort: { nextAttemptAt: 1 }, returnDocument: "after" }
  );

const postOne = async (share) => {
  const done = (fields) => SocialPost.updateOne({ _id: share._id }, { $set: { lockedUntil: null, ...fields } });
  try {
    const blog = share.blog ? await Blog.findById(share.blog).select(BLOG_FIELDS).lean() : null;
    if (!blog) throw new PlatformError("The blog was deleted.", { permanent: true });
    if (!blog.isPublished) throw new PlatformError("The blog is not live any more.", { permanent: true });
    // Never post links nobody else can open (e.g. a local API with APP_URL=http://localhost:...)
    if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(SITE_URL)) {
      throw new PlatformError(`APP_URL is ${SITE_URL}, so the post link would not work for anyone else. Set APP_URL to your live site, then retry.`, { permanent: true });
    }
    const account = await SocialAccount.findOne({ platform: share.platform, enabled: true });
    if (!account?.secret) throw new PlatformError(`${PLATFORMS[share.platform].label} is switched off or not connected.`, { permanent: true });

    const out = await PLATFORMS[share.platform].post(loadCreds(account), blog, account.publicInfo || {});
    await done({ status: "posted", postUrl: out.postUrl || "", postId: out.postId || "", error: "", postedAt: new Date() });
    if (account.lastError) await SocialAccount.updateOne({ _id: account._id }, { $set: { lastError: "" } });
    logger.info(`Social: posted "${blog.slug}" to ${share.platform}`);
    return true;
  } catch (err) {
    const permanent = Boolean(err.permanent);
    await done({
      status: "failed",
      error: (err.message || "Posting failed").slice(0, 500),
      // Temporary problems retry after 15, then 30 minutes; permanent ones wait for a manual Retry
      nextAttemptAt: new Date(Date.now() + 15 * 60 * 1000 * share.attempts),
      ...(permanent ? { attempts: MAX_ATTEMPTS } : {})
    });
    // Only errors from the platform itself (bad token, missing permission) are shown on its card
    if (permanent && err.status) await SocialAccount.updateOne({ platform: share.platform }, { $set: { lastError: err.message } });
    logger.warn(`Social: ${share.platform} failed for ${share.slug}: ${err.message}`);
    return false;
  }
};

/** Posts queued shares until the queue is empty or the time budget runs out. */
export const processPendingShares = async ({ timeBudgetMs = 25000, onlyIds } = {}) => {
  const started = Date.now();
  // A share stuck in "posting" means the server stopped mid-post: it may or may not have gone out,
  // so it is marked failed for a person to check rather than retried blindly.
  await SocialPost.updateMany(
    { status: "posting", lockedUntil: { $lt: new Date() } },
    { $set: { status: "failed", attempts: MAX_ATTEMPTS, lockedUntil: null, error: "Interrupted while posting. Check the platform before you retry." } }
  );
  const summary = { posted: 0, failed: 0 };
  while (Date.now() - started < timeBudgetMs) {
    const share = await claimNext(new Date(), onlyIds);
    if (!share) break;
    if (await postOne(share)) summary.posted += 1;
    else summary.failed += 1;
  }
  return summary;
};

/** Manual retry: resets the share and posts it now. */
export const retryShare = async (id) => {
  const share = await SocialPost.findOneAndUpdate(
    { _id: id, status: { $in: ["failed", "pending"] } },
    { $set: { status: "pending", attempts: 0, nextAttemptAt: new Date(), error: "" } },
    { returnDocument: "after" }
  );
  if (!share) return null;
  await processPendingShares({ onlyIds: [share._id], timeBudgetMs: 40000 });
  return SocialPost.findById(id).lean();
};

/** "Share now" for a live blog, to the given platforms (default: all switched on). Skips platforms it was already posted to. */
export const shareBlogNow = async (blogId, platforms) => {
  const blog = await Blog.findById(blogId).select(BLOG_FIELDS).lean();
  if (!blog) throw new PlatformError("Blog not found.", { permanent: true, status: 404 });
  if (!blog.isPublished) throw new PlatformError("Only live posts can be shared.", { permanent: true, status: 400 });
  const enabled = (await SocialAccount.find({ enabled: true, secret: { $ne: "" } }).select("platform").lean()).map((a) => a.platform);
  const targets = (platforms?.length ? platforms : enabled).filter((p) => enabled.includes(p));
  if (!targets.length) throw new PlatformError("No connected platform to share to.", { permanent: true, status: 400 });

  const ids = [];
  const skipped = [];
  for (const platform of targets) {
    const existing = await SocialPost.findOne({ blog: blog._id, platform });
    if (existing?.status === "posted" || existing?.status === "posting") {
      skipped.push(platform);
      continue;
    }
    const doc = existing
      ? await SocialPost.findByIdAndUpdate(existing._id, { $set: { status: "pending", attempts: 0, nextAttemptAt: new Date(), error: "", trigger: "manual" } }, { returnDocument: "after" })
      : await SocialPost.create({ blog: blog._id, title: blog.title, slug: blog.slug, platform, trigger: "manual" });
    ids.push(doc._id);
  }
  if (ids.length) await processPendingShares({ onlyIds: ids, timeBudgetMs: 45000 });
  return { shares: await SocialPost.find({ blog: blog._id }).sort({ platform: 1 }).lean(), skipped };
};

/** Caption previews for the editor (works on unsaved blog data). */
export const previewCaptions = (blog) =>
  Object.fromEntries(Object.keys(PLATFORMS).map((p) => [p, captionFor({ title: "", excerpt: "", tags: [], slug: "your-post", ...blog }, p)]));

/** When blogs are deleted, drop their queued/failed shares (posted ones stay in the log). */
export const forgetUnsentShares = (blogIds) =>
  SocialPost.deleteMany({ blog: { $in: blogIds }, status: { $ne: "posted" } }).catch((e) => logger.warn(`Social cleanup: ${e.message}`));
