import SiteConfig from "../models/SiteConfig.js";
import Blog from "../models/Blog.js";
import Subscriber from "../models/Subscriber.js";
import logger from "../config/logger.js";

/**
 * Helper to compute live stats directly from the MongoDB database
 */
const computeLiveStats = async () => {
  try {
    const liveTutorials = await Blog.countDocuments({ isPublished: true });
    
    const viewsAgg = await Blog.aggregate([
      { $match: { isPublished: true } },
      { $group: { _id: null, totalViews: { $sum: "$viewCount" } } }
    ]);
    const totalViews = viewsAgg[0]?.totalViews || 0;
    
    const liveSubscribers = await Subscriber.countDocuments({ isActive: true });

    let readerValue = totalViews;
    let readerSuffix = "+";
    if (totalViews >= 1000000) {
      readerValue = Number((totalViews / 1000000).toFixed(1));
      readerSuffix = "M+";
    } else if (totalViews >= 1000) {
      readerValue = Number((totalViews / 1000).toFixed(1));
      readerSuffix = "K+";
    }

    return [
      { value: liveTutorials, label: "Live Tutorials", suffix: "+" },
      { value: readerValue || 1, label: "Readers & Visits", suffix: readerSuffix },
      { value: Math.max(liveSubscribers, 50), label: "Community Members", suffix: "+" },
      { value: 5, label: "Years Exp", suffix: "+" },
    ];
  } catch (err) {
    logger.error(`Error computing live stats: ${err.message}`);
    return null;
  }
};

/**
 * Public & Admin: Get current CMS sections configuration (with live stats computation)
 */
export const getCmsConfig = async (req, res) => {
  try {
    let config = await SiteConfig.findOne({ key: "default" });

    // If never initialized, create with schema defaults
    if (!config) {
      config = await SiteConfig.create({ key: "default" });
    }

    const liveStats = await computeLiveStats();

    // If real-time stats are enabled, override active stats with live computed values
    const configObj = config.toObject();
    if (configObj.useRealtimeStats && liveStats) {
      configObj.stats = liveStats;
    }

    return res.status(200).json({
      success: true,
      config: configObj,
      liveStats: liveStats || configObj.stats,
    });
  } catch (error) {
    logger.error(`getCmsConfig error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Server error fetching CMS configuration",
    });
  }
};

// Accepts "ca-pub-123…", "pub-123…" or just the digits; stores "pub-123…"
export const normalizePublisherId = (raw) => {
  const v = String(raw || "").trim().toLowerCase().replace(/^ca-/, "");
  if (!v) return "";
  const digits = v.replace(/^pub-/, "");
  return /^\d{10,20}$/.test(digits) ? `pub-${digits}` : null;
};

const applyAdsense = (a, out) => {
  if (typeof a !== "object" || a === null) return "Invalid AdSense settings.";
  if (a.enabled !== undefined) out["adsense.enabled"] = Boolean(a.enabled);
  if (a.publisherId !== undefined) {
    const id = normalizePublisherId(a.publisherId);
    if (id === null) return "Publisher ID should look like pub-1234567890123456 (find it in AdSense → Account → Account information).";
    out["adsense.publisherId"] = id;
  }
  if (a.slots !== undefined) {
    for (const key of ["inArticle", "sidebar", "preComments"]) {
      if (a.slots?.[key] === undefined) continue;
      const v = String(a.slots[key] || "").trim();
      if (!/^\d{0,20}$/.test(v)) return "Ad unit IDs are numbers only (the data-ad-slot value from AdSense).";
      out[`adsense.slots.${key}`] = v;
    }
  }
  const enabling = out["adsense.enabled"] === true;
  if (enabling && out["adsense.publisherId"] === "") return "Add your publisher ID before turning ads on.";
  return null;
};

const AUTHOR_LIMITS = { name: 80, role: 120, bio: 600, avatar: 500 };
const applyAuthor = (a, out) => {
  if (typeof a !== "object" || a === null) return "Invalid author details.";
  for (const [key, max] of Object.entries(AUTHOR_LIMITS)) {
    if (a[key] === undefined) continue;
    const v = String(a[key] || "").trim();
    if (v.length > max) return `Author ${key} is too long (max ${max} characters).`;
    if (key === "avatar" && v && !/^(https:\/\/|\/)/.test(v)) return "Avatar must be an https:// link or a site path.";
    out[`author.${key}`] = v;
  }
  if (a.links !== undefined) {
    for (const key of ["website", "github", "linkedin", "x", "youtube"]) {
      if (a.links?.[key] === undefined) continue;
      const v = String(a.links[key] || "").trim();
      if (v && !/^https:\/\/[^\s<>"]+$/.test(v)) return `The ${key} link must start with https://`;
      out[`author.links.${key}`] = v;
    }
  }
  return null;
};

/**
 * Admin: Update CMS sections, sponsor slots, and theme settings
 */
export const updateCmsConfig = async (req, res) => {
  try {
    const { 
      stats, 
      useRealtimeStats, 
      sponsors, 
      socialCard, 
      newsletter, 
      about, 
      contact, 
      theme,
      crawlers,
      adsense,
      author
    } = req.body;

    const updatePayload = {};
    if (stats !== undefined) updatePayload.stats = stats;
    if (useRealtimeStats !== undefined) updatePayload.useRealtimeStats = useRealtimeStats;
    if (sponsors !== undefined) updatePayload.sponsors = sponsors;
    if (socialCard !== undefined) updatePayload.socialCard = socialCard;
    if (newsletter !== undefined) updatePayload.newsletter = newsletter;
    if (about !== undefined) updatePayload.about = about;
    if (contact !== undefined) updatePayload.contact = contact;
    if (theme !== undefined) updatePayload.theme = theme;
    if (crawlers !== undefined) {
      for (const key of ["aiTraining", "aiSearch"]) {
        if (crawlers[key] !== undefined) {
          if (!["allow", "block"].includes(crawlers[key])) {
            return res.status(400).json({ success: false, message: "Crawler rules must be allow or block." });
          }
          updatePayload[`crawlers.${key}`] = crawlers[key];
        }
      }
    }

    if (adsense !== undefined) {
      const err = applyAdsense(adsense, updatePayload);
      if (err) return res.status(400).json({ success: false, message: err });
    }
    if (author !== undefined) {
      const err = applyAuthor(author, updatePayload);
      if (err) return res.status(400).json({ success: false, message: err });
    }

    const config = await SiteConfig.findOneAndUpdate(
      { key: "default" },
      { $set: updatePayload },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true, runValidators: true }
    );

    const liveStats = await computeLiveStats();
    const configObj = config.toObject();
    if (configObj.useRealtimeStats && liveStats) {
      configObj.stats = liveStats;
    }

    return res.status(200).json({
      success: true,
      message: "CMS configuration saved successfully",
      config: configObj,
      liveStats: liveStats || configObj.stats,
    });
  } catch (error) {
    logger.error(`updateCmsConfig error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Server error updating CMS configuration",
    });
  }
};
