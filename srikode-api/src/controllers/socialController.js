import mongoose from "mongoose";
import SocialPost from "../models/SocialPost.js";
import SocialAccount from "../models/SocialAccount.js";
import logger from "../config/logger.js";
import {
  PLATFORMS,
  describeAccounts,
  connectAccount,
  testAccount,
  retryShare,
  shareBlogNow,
  previewCaptions,
  processPendingShares
} from "../services/social/index.js";

const validPlatform = (p) => Object.hasOwn(PLATFORMS, p);
const sendError = (res, err, fallback) => {
  const status = err.status >= 400 && err.status < 500 ? 400 : err.permanent ? 400 : 502;
  return res.status(err.status === 404 ? 404 : status).json({ success: false, message: err.message || fallback });
};

export const listSocialAccounts = async (req, res) => {
  try {
    return res.json({ success: true, accounts: await describeAccounts() });
  } catch (err) {
    logger.error(`listSocialAccounts error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load social accounts." });
  }
};

/** Body: { credentials: {...} } - checks them with the platform before saving. */
export const connectSocialAccount = async (req, res) => {
  const { platform } = req.params;
  if (!validPlatform(platform)) return res.status(404).json({ success: false, message: "Unknown platform." });
  try {
    await connectAccount(platform, req.body?.credentials || {});
    return res.json({ success: true, accounts: await describeAccounts() });
  } catch (err) {
    logger.warn(`connectSocialAccount ${platform}: ${err.message}`);
    return sendError(res, err, "Couldn't connect.");
  }
};

export const testSocialAccount = async (req, res) => {
  const { platform } = req.params;
  if (!validPlatform(platform)) return res.status(404).json({ success: false, message: "Unknown platform." });
  try {
    await testAccount(platform);
    return res.json({ success: true, accounts: await describeAccounts() });
  } catch (err) {
    return sendError(res, err, "Connection test failed.");
  }
};

/** Body: { enabled: boolean } */
export const toggleSocialAccount = async (req, res) => {
  const { platform } = req.params;
  if (!validPlatform(platform)) return res.status(404).json({ success: false, message: "Unknown platform." });
  const result = await SocialAccount.updateOne({ platform, secret: { $ne: "" } }, { $set: { enabled: Boolean(req.body?.enabled) } });
  if (!result.matchedCount) return res.status(400).json({ success: false, message: "Connect this platform first." });
  return res.json({ success: true, accounts: await describeAccounts() });
};

export const disconnectSocialAccount = async (req, res) => {
  const { platform } = req.params;
  if (!validPlatform(platform)) return res.status(404).json({ success: false, message: "Unknown platform." });
  await SocialAccount.deleteOne({ platform });
  logger.info(`Social account disconnected: ${platform}`);
  return res.json({ success: true, accounts: await describeAccounts() });
};

export const listSocialPosts = async (req, res) => {
  try {
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
    const filter = mongoose.Types.ObjectId.isValid(req.query.blog) ? { blog: req.query.blog } : {};
    const posts = await SocialPost.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    const counts = await SocialPost.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]);
    return res.json({ success: true, posts, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
  } catch (err) {
    logger.error(`listSocialPosts error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load the share log." });
  }
};

export const retrySocialPost = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Bad id." });
  try {
    const post = await retryShare(req.params.id);
    if (!post) return res.status(400).json({ success: false, message: "Only failed or waiting shares can be retried." });
    return res.json({ success: true, post });
  } catch (err) {
    return sendError(res, err, "Retry failed.");
  }
};

export const deleteSocialPost = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Bad id." });
  await SocialPost.deleteOne({ _id: req.params.id, status: { $ne: "posting" } });
  return res.json({ success: true });
};

/** Body: { platforms?: string[] } */
export const shareBlog = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.blogId)) return res.status(400).json({ success: false, message: "Bad id." });
  try {
    const platforms = Array.isArray(req.body?.platforms) ? req.body.platforms.filter(validPlatform) : undefined;
    return res.json({ success: true, ...(await shareBlogNow(req.params.blogId, platforms)) });
  } catch (err) {
    return sendError(res, err, "Sharing failed.");
  }
};

/** Body: { title, excerpt, tags, slug, socialCaption } - caption previews for the editor */
export const previewSocialCaptions = (req, res) => {
  const { title = "", excerpt = "", tags = [], slug = "", socialCaption = "" } = req.body || {};
  return res.json({ success: true, captions: previewCaptions({ title, excerpt, tags: Array.isArray(tags) ? tags : [], slug: slug || "your-post", socialCaption }) });
};

export const processSocialQueue = async (req, res) => {
  try {
    return res.json({ success: true, summary: await processPendingShares({ timeBudgetMs: 40000 }) });
  } catch (err) {
    logger.error(`processSocialQueue error: ${err.message}`);
    return res.status(500).json({ success: false, message: "Processing failed." });
  }
};
