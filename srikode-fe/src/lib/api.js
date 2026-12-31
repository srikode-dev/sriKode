import { loadingManager } from "./loadingManager";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

/**
 * Helper to execute JSON fetch queries against backend API.
 */
async function fetchJson(endpoint, options = {}) {
  const isClient = typeof window !== "undefined";
  if (isClient) {
    loadingManager.start();
  }
  const url = `${API_BASE_URL}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      const err = new Error(errorData.message || `HTTP error! status: ${res.status}`);
      err.status = res.status;
      throw err;
    }

    return await res.json();
  } catch (error) {
    // A missing post (404) is normal, not an error worth logging
    if (error.status !== 404) console.error(`API fetch error [${endpoint}]:`, error.message);
    throw error;
  } finally {
    if (isClient) {
      loadingManager.stop();
    }
  }
}

/**
 * Fetch all published blogs, optionally filtered by category or search.
 */
export async function getBlogs({ category, search, page = 1, limit = 10 } = {}) {
  let query = `?page=${page}&limit=${limit}`;
  if (category) query += `&category=${encodeURIComponent(category)}`;
  if (search) query += `&search=${encodeURIComponent(search)}`;

  const isDev = process.env.NODE_ENV !== "production";
  return fetchJson(`/blogs${query}`, isDev ? { cache: "no-store" } : { next: { revalidate: 30 } });
}

/**
 * Search posts as the reader types (browser only). Plain fetch, so the page loader bar
 * doesn't flash on every key press. signal: AbortController signal to drop stale searches.
 */
export async function searchBlogs(q, signal) {
  const res = await fetch(`${API_BASE_URL}/blogs?search=${encodeURIComponent(q)}&limit=8`, { signal });
  if (!res.ok) throw new Error("Search failed");
  const data = await res.json();
  return data.blogs || [];
}

/** "Was this post helpful?" vote. previous: the reader's earlier vote, when changing it. */
export async function sendHelpfulVote(slug, vote, previous) {
  const res = await fetch(`${API_BASE_URL}/blogs/post/${encodeURIComponent(slug)}/helpful`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vote, ...(previous ? { previous } : {}) }),
  });
  return res.ok;
}

/**
 * Fetch featured blogs (shown on main hero layouts).
 */
export async function getFeaturedBlogs() {
  const isDev = process.env.NODE_ENV !== "production";
  return fetchJson("/blogs/featured", isDev ? { cache: "no-store" } : { next: { revalidate: 30 } });
}

/**
 * Fetch every published blog (the server sends at most 100 per page, so this
 * asks for the remaining pages too). Same shape as getBlogs: { blogs, total }.
 */
export async function getAllBlogs() {
  const PAGE = 100;
  const first = await getBlogs({ limit: PAGE });
  const blogs = [...(first?.blogs || [])];
  const total = first?.total || blogs.length;
  const pages = Math.ceil(total / PAGE);
  if (pages > 1) {
    const rest = await Promise.all(
      Array.from({ length: pages - 1 }, (_, i) => getBlogs({ page: i + 2, limit: PAGE }).catch(() => ({ blogs: [] })))
    );
    rest.forEach((r) => blogs.push(...(r?.blogs || [])));
  }
  return { ...first, blogs, total, count: blogs.length, page: 1, pages: 1 };
}

/**
 * Fetch single blog post by its slug (views are counted separately, by TrafficTracker).
 * `preview` is the signed preview token from the admin for unpublished posts.
 */
export async function getBlogBySlug(slug, isPreview = "", customHeaders = {}) {
  if (!slug) throw new Error("Slug is required");
  const query = isPreview ? `?preview=${encodeURIComponent(isPreview)}` : "";
  const isDev = process.env.NODE_ENV !== "production";
  return fetchJson(
    `/blogs/post/${encodeURIComponent(slug)}${query}`,
    {
      cache: isDev || isPreview ? "no-store" : "default",
      headers: customHeaders,
      ...(!isDev && !isPreview ? { next: { revalidate: 30 } } : {})
    }
  );
}

/**
 * Fetch approved guest comments for a blog post.
 */
export async function getComments(slug) {
  return fetchJson(`/comments/post/${slug}`, { cache: "no-store" });
}

/**
 * Submit a guest comment for moderation.
 */
export async function submitComment(slug, { name, email, text, website }) {
  return fetchJson(`/comments/post/${slug}`, {
    method: "POST",
    body: JSON.stringify({ name, email, text, website }),
  });
}

/**
 * Fetch visible (non-hidden) cached YouTube video entries.
 */
export async function getVideos() {
  return fetchJson("/videos", { next: { revalidate: 300 } }); // Cache videos list for 5 minutes
}

/**
 * Submit contact inquiry form details.
 */
export async function submitContact({ name, email, subject, message, website }) {
  return fetchJson("/contact", {
    method: "POST",
    body: JSON.stringify({ name, email, subject, message, website }),
  });
}

/**
 * Subscribe email address to newsletter lists.
 */
export async function subscribeNewsletter(email, guard = {}) {
  return fetchJson("/newsletter/subscribe", {
    method: "POST",
    body: JSON.stringify({ email, ...guard }),
  });
}

/**
 * Fetch dynamic CMS site configuration (Stats, Social Card, Newsletter, About, Contact, Theme).
 */
/**
 * Settings text saved before the API stopped encoding "&" and quotes comes back as "&amp;" etc.
 * Turn those back into the characters (all of this is shown as plain text, never as HTML).
 */
const ENTITIES = { "&amp;": "&", "&quot;": '"', "&#x27;": "'", "&#39;": "'", "&#x2F;": "/" };
function plainText(v) {
  if (typeof v === "string") return v.replace(/&(amp|quot|#x27|#39|#x2F);/g, (m) => ENTITIES[m]);
  if (Array.isArray(v)) return v.map(plainText);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plainText(x)]));
  return v;
}

export async function getCmsConfig() {
  try {
    // Cached for a minute on the live site, so pages can be served from the cache
    // instead of asking the server on every visit. Changes in the admin show within a minute.
    const isDev = process.env.NODE_ENV !== "production";
    const res = await fetchJson("/cms", isDev ? { cache: "no-store" } : { next: { revalidate: 60 } });
    return plainText(res?.config || res?.data || null);
  } catch (error) {
    console.error("Failed to load CMS config:", error.message);
    return null;
  }
}


/** AdSense settings from the CMS, ready for the layout and ad units. */
export function adsenseFrom(cms) {
  const a = cms?.adsense || {};
  const id = /^pub-\d{10,20}$/.test(a.publisherId || "") ? a.publisherId : "";
  return {
    publisherId: id,
    client: id ? `ca-${id}` : "",
    enabled: Boolean(a.enabled && id),
    slots: a.slots || {}
  };
}

/**
 * The author to show on a post. Posts still carrying the old built-in default
 * ("SriKode Team") use the author saved in the admin (CMS → Author profile).
 */
export function authorFor(blog, cms) {
  const own = blog?.author || {};
  const site = cms?.author || {};
  const isDefault = !own.name || own.name === "SriKode Team";
  if (isDefault && site.name) {
    return { name: site.name, role: site.role, bio: site.bio, avatar: site.avatar, links: site.links || {} };
  }
  return { ...own, links: site.name && own.name === site.name ? site.links || {} : {} };
}
