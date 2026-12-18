import { APP_URL } from "../../config/envConfig.js";

export const SITE_URL = (APP_URL || "https://sri-kode-fe.vercel.app").replace(/\/+$/, "");
export const blogUrl = (blog) => `${SITE_URL}/blog/${blog.slug}`;

// Older posts were stored with HTML entities by the XSS sanitizer
const unescapeHtml = (s = "") =>
  String(s).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&#x2F;/g, "/").replace(/&amp;/g, "&");

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
export const graphemeLength = (s) => [...segmenter.segment(s)].length;
const clip = (s, max) => {
  const parts = [...segmenter.segment(s)].map((p) => p.segment);
  return parts.length <= max ? s : parts.slice(0, Math.max(0, max - 1)).join("").trimEnd() + "…";
};

/** "react hooks" -> "#ReactHooks"; tags that leave nothing usable are dropped. */
export const hashtagsFor = (blog, max = 4) => {
  const seen = new Set();
  return (blog.tags || [])
    .map((t) => unescapeHtml(t).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(" ").filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(""))
    .filter((t) => t && !/^\d+$/.test(t) && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase()))
    .slice(0, max)
    .map((t) => `#${t}`);
};

/** The caption body: the blog's own social caption if set, else title + excerpt. */
const bodyFor = (blog) => {
  const custom = unescapeHtml(blog.socialCaption || "").trim();
  if (custom) return custom.replace(/\{url\}/g, blogUrl(blog));
  const title = unescapeHtml(blog.title).trim();
  const excerpt = unescapeHtml(blog.excerpt || "").trim();
  return excerpt ? `${title}\n\n${excerpt}` : title;
};

const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Caption text per platform, sized to that platform's limits. */
export const captionFor = (blog, platform) => {
  const url = blogUrl(blog);
  const body = bodyFor(blog);
  const hasCustom = Boolean((blog.socialCaption || "").trim());
  switch (platform) {
    case "telegram": {
      // Photo captions max out at 1024 characters
      const tags = hashtagsFor(blog, 4).join(" ");
      const link = `<a href="${escapeHtml(url)}">Read the full article →</a>`;
      const [first, ...rest] = body.split("\n");
      const head = hasCustom ? escapeHtml(body) : `<b>${escapeHtml(first)}</b>${rest.length ? "\n" + escapeHtml(rest.join("\n")) : ""}`;
      const room = 1024 - link.length - tags.length - 8;
      return `${head.length > room ? clip(head.replace(/<\/?b>/g, ""), room) : head}\n\n${link}${tags ? `\n\n${tags}` : ""}`;
    }
    case "bluesky": {
      // 300 graphemes; the link goes in the link card, not the text
      const tags = hashtagsFor(blog, 3).join(" ");
      const room = 300 - (tags ? graphemeLength(tags) + 2 : 0);
      return `${clip(body, room)}${tags ? `\n\n${tags}` : ""}`;
    }
    case "linkedin":
    case "facebook":
    default: {
      const tags = hashtagsFor(blog, 5).join(" ");
      // A custom caption that already places {url} does not get the link added twice
      const linkLine = /\{url\}/.test(blog.socialCaption || "") ? "" : `\n\nRead it here: ${url}`;
      return `${clip(body, 2500)}${linkLine}${tags ? `\n\n${tags}` : ""}`;
    }
  }
};

export const cardTitle = (blog) => clip(unescapeHtml(blog.title).trim(), 200);
export const cardDescription = (blog) => clip(unescapeHtml(blog.excerpt || "").trim(), 300);

/** ImageKit can serve any stored image as JPEG, which every platform accepts. */
export const jpegUrl = (url, width = 1200) => {
  if (!url) return "";
  if (!/^https:\/\/ik\.imagekit\.io\//.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}tr=f-jpg,w-${width},q-85`;
};

export const fetchImageBytes = async (url, maxBytes) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`Cover image download failed (${res.status})`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (maxBytes && buf.length > maxBytes) throw new Error("Cover image is too large");
  return buf;
};
