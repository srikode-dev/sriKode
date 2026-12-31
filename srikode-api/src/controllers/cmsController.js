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
    for (const key of ["inArticle", "sidebar", "preComments", "feed", "sidebarSticky", "endOfPost", "midArticle", "aboveFooter"]) {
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

const FESTIVE_DECOR = ["none", "snow", "fireworks", "embers", "kites", "tricolour", "petals", "colours", "crescent", "diyas"];
const FESTIVE_ACCENTS = ["festive", "gold", "fire", "sky", "tricolour", "peace", "holi", "emerald", "rose", "peacock", "blue"];
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Checks the festival list from the admin and adds it to the update. Returns an error message or null. */
function applyFestive(festive, out) {
  if (typeof festive !== "object" || festive === null) return "Invalid festive settings.";
  if (festive.enabled !== undefined) {
    if (typeof festive.enabled !== "boolean") return "Invalid festive switch.";
    out["festive.enabled"] = festive.enabled;
  }
  if (festive.events !== undefined) {
    if (!Array.isArray(festive.events) || festive.events.length > 60) return "Up to 60 festivals can be saved.";
    const events = [];
    for (const e of festive.events) {
      // The request cleaner turns & < > " ' into HTML codes; festival text is always shown as plain
      // text (never as HTML), so it is stored as typed: "Sankranti & Pongal", not "&amp;".
      const plain = (v) => v.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&#x2F;/g, "/").replace(/&amp;/g, "&");
      const text = (v, max) => (typeof v === "string" ? plain(v).trim().slice(0, max) : "");
      const ev = {
        name: text(e?.name, 60),
        greeting: text(e?.greeting, 80),
        message: text(e?.message, 140),
        emoji: text(e?.emoji, 8) || "🎉",
        decor: FESTIVE_DECOR.includes(e?.decor) ? e.decor : "none",
        accent: FESTIVE_ACCENTS.includes(e?.accent) ? e.accent : "blue",
        startDate: e?.startDate,
        endDate: e?.endDate,
        active: e?.active !== false,
      };
      if (!ev.name || !ev.greeting) return "Every festival needs a name and a greeting.";
      if (!DAY_RE.test(ev.startDate || "") || !DAY_RE.test(ev.endDate || "")) return `"${ev.name}" needs a start and end date.`;
      if (ev.endDate < ev.startDate) return `"${ev.name}" ends before it starts.`;
      events.push(ev);
    }
    out["festive.events"] = events;
  }
  return null;
}

/**
 * The request cleaner encodes & and quotes in every text ("Git & GitHub" -> "Git &amp; GitHub").
 * Settings text is only ever shown as plain text, so store those as typed (tags are already dealt with by the cleaner).
 */
const ENTITIES = { "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&#x2F;": "/" };
function asTyped(v) {
  if (typeof v === "string") return v.replace(/&(amp|quot|#x27|#39|#x2F);/g, (m) => ENTITIES[m]);
  if (Array.isArray(v)) return v.map(asTyped);
  if (v && typeof v === "object" && !(v instanceof Date)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, asTyped(x)]));
  return v;
}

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
      author,
      festive
    } = req.body;

    const updatePayload = {};
    if (stats !== undefined) updatePayload.stats = stats;
    if (useRealtimeStats !== undefined) updatePayload.useRealtimeStats = useRealtimeStats;
    if (sponsors !== undefined) updatePayload.sponsors = sponsors;
    if (socialCard !== undefined) updatePayload.socialCard = socialCard;
    if (newsletter !== undefined) updatePayload.newsletter = newsletter;
    if (about !== undefined) updatePayload.about = about;
    if (contact !== undefined) updatePayload.contact = contact;
    if (theme !== undefined) {
      // Theme colours go straight into the site's CSS, so only real colour codes (#RGB, #RRGGBB, #RRGGBBAA) are accepted
      const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
      if (!theme || typeof theme !== "object") return res.status(400).json({ success: false, message: "Theme colours are missing." });
      const clean = {};
      for (const key of ["primaryColor", "primaryHover", "primaryLight", "primaryText", "accentColor"]) {
        if (theme[key] === undefined || theme[key] === "") continue;
        if (typeof theme[key] !== "string" || !HEX.test(theme[key].trim())) {
          return res.status(400).json({ success: false, message: `"${theme[key]}" isn't a colour code. Use one like #2563eb.` });
        }
        clean[key] = theme[key].trim();
      }
      updatePayload.theme = clean;
    }
    if (festive !== undefined) {
      const err = applyFestive(festive, updatePayload);
      if (err) return res.status(400).json({ success: false, message: err });
    }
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
      { $set: asTyped(updatePayload) },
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
