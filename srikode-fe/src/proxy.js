import { NextResponse } from "next/server";
import { isbot } from "isbot";
import { SITE_URL, SITE_HOST } from "@/lib/site";

// Earlier addresses of the site. Once NEXT_PUBLIC_SITE_URL points to a new domain, requests
// to these are sent there with a permanent (301) redirect, keeping the path and query.
const OLD_HOSTS = ["srikode.srikantsahu.in", "www.srikode.srikantsahu.in"];

/**
 * Logs page requests from bots and crawlers (Googlebot, AI crawlers, link previews, scrapers...)
 * so the admin can compare them with real readers. Real readers are counted by their browser
 * (TrafficTracker), never here. The log call runs after the response, so pages aren't slowed down.
 */
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

// ── Real 404s for missing posts ───────────────────────────────────────────
// Pages stream (loading screens), which fixes the status at 200 before the page
// knows the post is missing. Checking here, before rendering, lets a missing post
// return a true 404. Posts that exist are remembered for 10 minutes.
const POST_PATH = /^\/blog\/([^/]+)\/?$/;
const known = new Map(); // slug -> expiry time
const KNOWN_MS = 10 * 60 * 1000;

async function postExists(slug, previewToken = "") {
  // Draft previews are checked fresh every time (the API validates the token)
  if (previewToken) {
    try {
      const res = await fetch(`${API}/blogs/post/${encodeURIComponent(slug)}?preview=${encodeURIComponent(previewToken)}`, { method: "HEAD", signal: AbortSignal.timeout(1500) });
      return res.status !== 404;
    } catch {
      return true;
    }
  }
  const hit = known.get(slug);
  if (hit && hit > Date.now()) return true;
  try {
    const res = await fetch(`${API}/blogs/post/${encodeURIComponent(slug)}`, { method: "HEAD", signal: AbortSignal.timeout(1500) });
    if (res.status === 404) return false;
    if (res.ok) {
      if (known.size > 2000) known.clear();
      known.set(slug, Date.now() + KNOWN_MS);
    }
  } catch {
    // API slow or down: let the page handle it as before
  }
  return true;
}

export async function proxy(request, event) {
  const host = (request.headers.get("host") || "").toLowerCase();
  if (OLD_HOSTS.includes(host) && host !== SITE_HOST) {
    const { pathname, search } = request.nextUrl;
    return NextResponse.redirect(`${SITE_URL}${pathname}${search}`, 301);
  }
  const ua = request.headers.get("user-agent") || "";
  const path = request.nextUrl.pathname;
  if (!ua || isbot(ua)) {
    event.waitUntil(
      fetch(`${API}/analytics/bot`, {
        method: "POST",
        // BOT_LOG_SECRET (server-only, same value as on the API) proves the log comes from this site
        headers: { "Content-Type": "text/plain", ...(process.env.BOT_LOG_SECRET ? { "x-bot-log-secret": process.env.BOT_LOG_SECRET } : {}) },
        body: JSON.stringify({ ua: ua || "", path }),
        signal: AbortSignal.timeout(3000)
      }).catch(() => {})
    );
  }

  const post = POST_PATH.exec(path);
  // Draft preview from the admin: show it through the always-live preview route (same address in the browser)
  const previewToken = request.nextUrl.searchParams.get("preview");
  if (post) {
    let slug = post[1];
    try { slug = decodeURIComponent(slug); } catch { /* keep raw */ }
    if (!(await postExists(slug, previewToken || ""))) {
      // An unmatched path renders the site's not-found page with a real 404 status
      return NextResponse.rewrite(new URL("/__post-not-found", request.url), { status: 404 });
    }
    if (previewToken) {
      return NextResponse.rewrite(new URL(`/blog-preview/${post[1]}/${encodeURIComponent(previewToken)}`, request.url));
    }
  }
  return NextResponse.next();
}

export const config = {
  // Pages plus robots.txt / sitemap.xml; skip Next.js assets, images and other static files
  matcher: ["/((?!_next/|api/|favicon\\.ico|icon\\.png|.*\\.(?:png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf)$).*)"]
};
