import crypto from "crypto";
import { isbot } from "isbot";
import { JWT_SECRET } from "../config/envConfig.js";

/**
 * Helpers for the traffic analytics: who is a bot (and which kind), what device a reader uses,
 * and where they came from. Nothing here stores IP addresses.
 */

// [label, category, pattern]: first match wins, so specific names come before generic ones
const BOTS = [
  // Search engines (and Google's ad crawlers: AdSense reviews your pages with Mediapartners-Google)
  ["Google AdSense crawler", "search", /Mediapartners-Google/i],
  ["Google Ads crawler", "search", /AdsBot-Google/i],
  ["Google Inspection Tool", "search", /Google-InspectionTool/i],
  ["Googlebot", "search", /Googlebot|Storebot-Google|GoogleOther|Google-Read-Aloud/i],
  ["Bingbot", "search", /bingbot|BingPreview|msnbot/i],
  ["DuckDuckBot", "search", /DuckDuckBot|DuckAssistBot/i],
  ["Applebot", "search", /Applebot/i],
  ["YandexBot", "search", /Yandex/i],
  ["Baidu", "search", /Baiduspider/i],
  ["Yahoo Slurp", "search", /Slurp/i],
  ["PetalBot", "search", /PetalBot/i],
  ["Other search engine", "search", /SeznamBot|Sogou|Qwantify|Exabot|MojeekBot|Bravebot/i],
  // AI crawlers and AI assistants fetching pages
  ["GPTBot (OpenAI)", "ai", /GPTBot/i],
  ["ChatGPT", "ai", /ChatGPT-User|OAI-SearchBot/i],
  ["ClaudeBot (Anthropic)", "ai", /ClaudeBot|Claude-User|Claude-SearchBot|anthropic-ai/i],
  ["PerplexityBot", "ai", /Perplexity/i],
  ["Common Crawl", "ai", /CCBot/i],
  ["Bytespider (TikTok)", "ai", /Bytespider|TikTokSpider/i],
  ["Amazonbot", "ai", /Amazonbot/i],
  ["Meta AI", "ai", /meta-externalagent|meta-externalfetcher|FacebookBot/i],
  ["Other AI crawler", "ai", /cohere-ai|Diffbot|YouBot|MistralAI|DeepSeek|Timpibot|ImagesiftBot|omgili|AI2Bot|PanguBot|Kangaroo Bot/i],
  // Link previews when someone shares a post
  ["Facebook preview", "social", /facebookexternalhit|facebookcatalog/i],
  ["LinkedIn preview", "social", /LinkedInBot/i],
  ["Telegram preview", "social", /TelegramBot/i],
  ["X / Twitter preview", "social", /Twitterbot/i],
  ["WhatsApp preview", "social", /WhatsApp/i],
  ["Slack preview", "social", /Slackbot|Slack-ImgProxy/i],
  ["Discord preview", "social", /Discordbot/i],
  ["Bluesky preview", "social", /Bluesky|Cardyb/i],
  ["Other link preview", "social", /Pinterest|redditbot|Embedly|Iframely|SkypeUriPreview|vkShare|Mastodon|Snapchat/i],
  // SEO tools
  ["Ahrefs", "seo", /AhrefsBot|AhrefsSiteAudit/i],
  ["Semrush", "seo", /SemrushBot|SiteAuditBot/i],
  ["Other SEO tool", "seo", /MJ12bot|DotBot|Screaming Frog|rogerbot|DataForSeoBot|BLEXBot|serpstatbot|SeekportBot|barkrowler/i],
  // Uptime checks and hosting
  ["Vercel", "monitor", /vercel/i],
  ["Uptime monitor", "monitor", /UptimeRobot|Pingdom|StatusCake|Better ?Uptime|Site24x7|Checkly|Datadog|Freshping|HetrixTools|uptime/i],
  // Browser automation and speed tests
  ["Lighthouse / PageSpeed", "automation", /Lighthouse|PageSpeed|GTmetrix/i],
  ["Headless browser", "automation", /HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|electron/i],
  // Scripts and scrapers
  ["Script / scraper", "script", /curl|wget|python|aiohttp|httpx|Go-http-client|node-fetch|undici|axios|okhttp|Java\/|libwww|Scrapy|PostmanRuntime|insomnia|Ruby|PHP\//i]
];

export const BOT_CATEGORIES = {
  search: "Search engines",
  ai: "AI crawlers",
  social: "Link previews",
  seo: "SEO tools",
  monitor: "Uptime & hosting",
  automation: "Automation",
  script: "Scripts & scrapers",
  other: "Other bots"
};

/** Returns { name, category } for a bot user agent, or null for a normal browser. */
export const classifyBot = (ua = "") => {
  const text = String(ua || "");
  if (!text.trim()) return { name: "No user agent", category: "script" };
  for (const [name, category, pattern] of BOTS) {
    if (pattern.test(text)) return { name, category };
  }
  return isbot(text) ? { name: "Other bot", category: "other" } : null;
};

export const parseDevice = (ua = "") => {
  const s = String(ua);
  const device = /iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(s)
    ? "Tablet"
    : /Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s)
      ? "Mobile"
      : "Desktop";
  const browser = /Edg\//.test(s) ? "Edge"
    : /OPR\/|Opera/.test(s) ? "Opera"
    : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /Firefox|FxiOS/.test(s) ? "Firefox"
    : /CriOS|Chrome\//.test(s) ? "Chrome"
    : /Safari\//.test(s) ? "Safari"
    : "Other";
  const os = /Windows/.test(s) ? "Windows"
    : /Android/.test(s) ? "Android"
    : /iPhone|iPad|iPod/.test(s) ? "iOS"
    : /Mac OS X|Macintosh/.test(s) ? "macOS"
    : /CrOS/.test(s) ? "ChromeOS"
    : /Linux/.test(s) ? "Linux"
    : "Other";
  return { device, browser, os };
};

const REFERRERS = [
  ["search", /(^|\.)google\.|(^|\.)bing\.com$|duckduckgo\.com$|search\.yahoo\.|yandex\.|ecosia\.org$|baidu\.com$|search\.brave\.com$|startpage\.com$|qwant\.com$/i],
  ["ai", /chatgpt\.com$|chat\.openai\.com$|perplexity\.ai$|claude\.ai$|gemini\.google\.com$|copilot\.microsoft\.com$|you\.com$|phind\.com$/i],
  ["social", /linkedin\.com$|lnkd\.in$|(^|\.)t\.me$|telegram\.|facebook\.com$|(^|\.)fb\.com$|(^|\.)fb\.me$|twitter\.com$|(^|\.)x\.com$|(^|\.)t\.co$|bsky\.app$|reddit\.com$|youtube\.com$|youtu\.be$|instagram\.com$|whatsapp\.|threads\.net$|news\.ycombinator\.com$|dev\.to$|hashnode\.|medium\.com$|discord\.(com|gg)$|pinterest\./i],
  ["email", /mail\.google\.com$|outlook\.|mail\.yahoo\.|mail\.zoho\.|proton\.me$/i]
];

/**
 * Where a visit came from: { refType: direct|search|social|ai|email|other|internal, refHost }.
 * A "gemini.google.com" referrer counts as AI, not search (AI patterns are checked on exact hosts first).
 */
export const classifyReferrer = (referrer, { siteHost = "", extraHosts = [], utmSource = "", utmMedium = "" } = {}) => {
  const utm = String(utmSource || "").toLowerCase().slice(0, 60);
  if (String(utmMedium).toLowerCase() === "email" || /newsletter|email/.test(utm)) return { refType: "email", refHost: utm || "email" };
  let host = "";
  try {
    host = referrer ? new URL(referrer).hostname.replace(/^www\./, "").toLowerCase() : "";
  } catch {
    host = "";
  }
  if (!host) {
    if (!utm) return { refType: "direct", refHost: "" };
    host = utm;
  }
  const own = [siteHost, ...extraHosts].filter(Boolean);
  if (own.some((h) => host === h || host.endsWith(`.${h}`))) return { refType: "internal", refHost: host };
  if (REFERRERS[1][1].test(host)) return { refType: "ai", refHost: host };
  for (const [type, pattern] of REFERRERS) if (pattern.test(host)) return { refType: type, refHost: host };
  return { refType: "other", refHost: host.slice(0, 100) };
};

/** IST calendar day "YYYY-MM-DD". */
export const istDay = (d = new Date()) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);

/**
 * Anonymous visitor id: a hash of IP + browser that changes every day (the salt includes the date),
 * so a reader can't be followed across days and the IP itself is never stored.
 */
export const visitorHash = (ip, ua, day) =>
  crypto
    .createHmac("sha256", `${JWT_SECRET || "srikode"}:visit:${day}`)
    .update(`${ip || ""}|${ua || ""}`)
    .digest("base64url")
    .slice(0, 22);
