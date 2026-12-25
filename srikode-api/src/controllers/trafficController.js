import Blog from "../models/Blog.js";
import BlogAnalytics from "../models/BlogAnalytics.js";
import Visit from "../models/Visit.js";
import BotDaily from "../models/BotDaily.js";
import logger from "../config/logger.js";
import { APP_URL } from "../config/envConfig.js";
import { classifyBot, classifyReferrer, parseDevice, istDay, visitorHash, BOT_CATEGORIES } from "../utils/visitorInfo.js";

// Earlier addresses of the site: links from them count as "inside the site" after a domain move
const OLD_HOSTS = ["srikode.srikantsahu.in"];

const SITE_HOST = (() => {
  try {
    return new URL(APP_URL || "https://srikode.srikantsahu.in").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
})();

// The beacon is sent as text/plain (no CORS preflight), so the body may arrive as a string
const readBody = (req) => {
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body || {};
};

const cleanPath = (p) => {
  const path = String(p || "").split(/[?#]/)[0].slice(0, 200);
  return path.startsWith("/") ? path : "";
};

const geo = (req) => ({
  country: String(req.headers["x-vercel-ip-country"] || req.headers["cf-ipcountry"] || "Unknown").toUpperCase().slice(0, 8) || "Unknown",
  city: decodeURIComponent(String(req.headers["x-vercel-ip-city"] || req.headers["cf-ipcity"] || "Unknown")).slice(0, 60) || "Unknown"
});

const recordBot = (bot, path) =>
  BotDaily.updateOne(
    { day: istDay(), name: bot.name },
    { $inc: { hits: 1 }, $set: { category: bot.category, lastPath: path, lastAt: new Date() } },
    { upsert: true }
  );

/**
 * POST /analytics/hit  (public, sent by the reader's browser a few seconds after a page opens)
 * body: { path, referrer?, landing?, utmSource?, utmMedium?, webdriver? }
 */
export const recordHit = async (req, res) => {
  try {
    const body = readBody(req);
    const path = cleanPath(body.path);
    if (!path) return res.status(204).end();
    const ua = String(req.headers["user-agent"] || "").slice(0, 400);

    // Bots that do run JavaScript (headless browsers, automation) are logged as bots, not readers
    const bot = classifyBot(ua) || (body.webdriver ? { name: "Headless browser", category: "automation" } : null);
    if (bot) {
      await recordBot(bot, path);
      return res.status(204).end();
    }

    const day = istDay();
    const vh = visitorHash(req.ip, ua, day);
    const ref = body.landing
      ? classifyReferrer(body.referrer, { siteHost: SITE_HOST, extraHosts: OLD_HOSTS, utmSource: body.utmSource, utmMedium: body.utmMedium })
      : { refType: "internal", refHost: "" };
    const slug = path.match(/^\/blog\/([^/]+)\/?$/)?.[1];
    const blog = slug ? await Blog.findOne({ slug: decodeURIComponent(slug), isPublished: true }).select("_id").lean() : null;
    const where = geo(req);

    try {
      await Visit.create({ day, vh, path, blog: blog?._id || null, ...where, ...ref, landing: !!body.landing, ...parseDevice(ua) });
    } catch (err) {
      if (err.code === 11000) return res.status(204).end(); // already counted today
      throw err;
    }

    // A real, first-today view of a post: this is now the only thing that raises its view count
    if (blog) {
      const now = new Date();
      const date = `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`;
      await Promise.all([
        Blog.updateOne({ _id: blog._id }, { $inc: { viewCount: 1 } }),
        BlogAnalytics.updateOne({ blog: blog._id, date, country: where.country, city: where.city }, { $inc: { views: 1 } }, { upsert: true })
      ]);
    }
    return res.status(204).end();
  } catch (error) {
    logger.error(`recordHit error: ${error.message}`);
    return res.status(204).end(); // never bother the reader with tracking errors
  }
};

/** POST /analytics/engage  (sent when the reader leaves the page) body: { path, seconds, scroll } */
export const recordEngagement = async (req, res) => {
  try {
    const body = readBody(req);
    const path = cleanPath(body.path);
    const ua = String(req.headers["user-agent"] || "").slice(0, 400);
    if (!path || classifyBot(ua)) return res.status(204).end();
    const seconds = Math.min(Math.max(Math.round(Number(body.seconds) || 0), 0), 4 * 3600);
    const scroll = Math.min(Math.max(Math.round(Number(body.scroll) || 0), 0), 100);
    const day = istDay();
    await Visit.updateOne(
      { vh: visitorHash(req.ip, ua, day), day, path },
      {
        // never lower what was already recorded for this visit
        $max: { seconds, scroll },
        ...(scroll >= 50 || seconds >= 30 ? { $set: { engaged: true } } : {})
      }
    );
    return res.status(204).end();
  } catch (error) {
    logger.error(`recordEngagement error: ${error.message}`);
    return res.status(204).end();
  }
};

/**
 * POST /analytics/bot  (public, called by the website's server for page requests from bots)
 * body: { ua, path }. Only user agents that really look like bots are counted.
 */
export const recordBotHit = async (req, res) => {
  try {
    const body = readBody(req);
    const bot = classifyBot(String(body.ua || "").slice(0, 400));
    const path = cleanPath(body.path) || "/";
    if (bot) await recordBot(bot, path);
    return res.status(204).end();
  } catch (error) {
    logger.error(`recordBotHit error: ${error.message}`);
    return res.status(204).end();
  }
};

// Known cloud data-centre towns: views from here are almost always servers and bots, not readers
const DATA_CENTRE_CITIES = new Set([
  "council bluffs", "the dalles", "boardman", "santa clara", "leesburg", "seattle", "quincy", "san jose",
  "moncks corner", "pryor", "lenoir", "hillsboro", "sterling", "manassas", "reston", "herndon", "columbus",
  "north charleston", "des moines", "dublin", "frankfurt am main", "amsterdam"
]);

/**
 * The old counter (before browser-side counting) also counted the website's own server and bots.
 * Splits that history into an estimate. Old records are those dated up to the day real-reader tracking began.
 */
const legacyEstimate = async (trackingSince) => {
  const until = trackingSince ? istDay(new Date(trackingSince)) : istDay();
  const rows = await BlogAnalytics.aggregate([
    {
      $addFields: {
        iso: { $concat: [{ $substr: ["$date", 6, 4] }, "-", { $substr: ["$date", 3, 2] }, "-", { $substr: ["$date", 0, 2] }] }
      }
    },
    { $match: { iso: { $lte: until } } },
    { $group: { _id: { country: "$country", city: "$city" }, views: { $sum: "$views" }, first: { $min: "$iso" } } }
  ]);
  const out = { from: null, until, total: 0, server: 0, dataCentre: 0, unknown: 0, likelyReal: 0, realCountries: {} };
  for (const r of rows) {
    const country = r._id.country || "Unknown";
    let city = String(r._id.city || "");
    try {
      city = decodeURIComponent(city);
    } catch {
      // keep as is
    }
    const c = city.toLowerCase();
    out.total += r.views;
    if (!out.from || r.first < out.from) out.from = r.first;
    if (country === "US" && c === "ashburn") out.server += r.views; // Vercel's own server region (double counts)
    else if (DATA_CENTRE_CITIES.has(c)) out.dataCentre += r.views;
    else if (country === "Unknown") out.unknown += r.views;
    else {
      out.likelyReal += r.views;
      out.realCountries[country] = (out.realCountries[country] || 0) + r.views;
    }
  }
  out.realCountries = Object.entries(out.realCountries)
    .map(([name, views]) => ({ name, views }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 6);
  return out;
};

const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const top = (field, match, limit = 8) => [
  { $match: match },
  { $group: { _id: `$${field}`, views: { $sum: 1 } } },
  { $sort: { views: -1 } },
  { $limit: limit },
  { $project: { _id: 0, name: { $ifNull: ["$_id", "Unknown"] }, views: 1 } }
];

// Chart groups for bot categories
const BOT_GROUP = { search: "search", ai: "crawlers", seo: "crawlers", social: "crawlers", monitor: "crawlers", script: "scrapers", automation: "scrapers", other: "scrapers" };
const botsFor = (r) => ({ bots: r?.total || 0, botsSearch: r?.search || 0, botsCrawlers: r?.crawlers || 0, botsScrapers: r?.scrapers || 0 });

/** GET /analytics/traffic?days=30  (admin) */
export const getTraffic = async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 365);
    const today = istDay();
    const from = addDays(today, -(days - 1));
    const match = { day: { $gte: from, $lte: today } };

    const [daily, totals, botsByName, pages, referrers, refHosts, devices, browsers, os, countries, first] = await Promise.all([
      Visit.aggregate([
        { $match: match },
        { $group: { _id: "$day", views: { $sum: 1 }, visitors: { $addToSet: "$vh" }, engaged: { $sum: { $cond: ["$engaged", 1, 0] } } } },
        { $project: { day: "$_id", _id: 0, views: 1, engaged: 1, visitors: { $size: "$visitors" } } }
      ]),
      Visit.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            views: { $sum: 1 },
            engaged: { $sum: { $cond: ["$engaged", 1, 0] } },
            seconds: { $avg: { $cond: [{ $gt: ["$seconds", 0] }, "$seconds", null] } },
            visitorDays: { $addToSet: { $concat: ["$day", ":", "$vh"] } }
          }
        },
        { $project: { _id: 0, views: 1, engaged: 1, avgSeconds: { $round: [{ $ifNull: ["$seconds", 0] }, 0] }, visitors: { $size: "$visitorDays" } } }
      ]),
      BotDaily.aggregate([
        { $match: match },
        { $group: { _id: { name: "$name", category: "$category" }, hits: { $sum: "$hits" }, lastAt: { $max: "$lastAt" } } },
        { $sort: { hits: -1 } },
        { $project: { _id: 0, name: "$_id.name", category: "$_id.category", hits: 1, lastAt: 1 } }
      ]),
      Visit.aggregate([
        { $match: match },
        { $group: { _id: "$path", views: { $sum: 1 }, engaged: { $sum: { $cond: ["$engaged", 1, 0] } }, blog: { $first: "$blog" } } },
        { $sort: { views: -1 } },
        { $limit: 15 },
        { $lookup: { from: "blogs", localField: "blog", foreignField: "_id", as: "b", pipeline: [{ $project: { title: 1 } }] } },
        { $project: { _id: 0, path: "$_id", views: 1, engaged: 1, title: { $first: "$b.title" } } }
      ]),
      Visit.aggregate(top("refType", { ...match, landing: true }, 10)),
      Visit.aggregate(top("refHost", { ...match, landing: true, refHost: { $nin: ["", null] } }, 10)),
      Visit.aggregate(top("device", match)),
      Visit.aggregate(top("browser", match)),
      Visit.aggregate(top("os", match)),
      Visit.aggregate(top("country", match, 12)),
      Visit.findOne({}).sort({ at: 1 }).select("at").lean()
    ]);

    // Bot hits per day for the chart, split into search engines, crawlers and scrapers
    const botDaily = await BotDaily.aggregate([
      { $match: match },
      { $group: { _id: { day: "$day", category: "$category" }, hits: { $sum: "$hits" } } }
    ]);
    const byDay = new Map(daily.map((d) => [d.day, d]));
    const botsByDay = new Map();
    for (const d of botDaily) {
      const row = botsByDay.get(d._id.day) || { total: 0, search: 0, crawlers: 0, scrapers: 0 };
      row.total += d.hits;
      row[BOT_GROUP[d._id.category] || "scrapers"] += d.hits;
      botsByDay.set(d._id.day, row);
    }
    const series = [];
    for (let i = 0; i < days; i++) {
      const day = addDays(from, i);
      const d = byDay.get(day);
      series.push({ day, visitors: d?.visitors || 0, views: d?.views || 0, engaged: d?.engaged || 0, ...botsFor(botsByDay.get(day)) });
    }

    const botCategories = Object.entries(
      botsByName.reduce((acc, b) => ({ ...acc, [b.category]: (acc[b.category] || 0) + b.hits }), {})
    )
      .map(([category, hits]) => ({ category, label: BOT_CATEGORIES[category] || category, hits }))
      .sort((a, b) => b.hits - a.hits);

    const t = totals[0] || { views: 0, engaged: 0, avgSeconds: 0, visitors: 0 };
    const legacy = await legacyEstimate(first?.at);
    return res.status(200).json({
      success: true,
      range: { from, to: today, days },
      trackingSince: first?.at || null,
      legacy,
      totals: { ...t, botHits: botsByName.reduce((sum, b) => sum + b.hits, 0) },
      series,
      bots: { byName: botsByName.slice(0, 25), byCategory: botCategories },
      pages,
      referrers,
      refHosts,
      devices,
      browsers,
      os,
      countries
    });
  } catch (error) {
    logger.error(`getTraffic error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load traffic." });
  }
};
