import { NextResponse } from "next/server";
import { isbot } from "isbot";

/**
 * Logs page requests from bots and crawlers (Googlebot, AI crawlers, link previews, scrapers...)
 * so the admin can compare them with real readers. Real readers are counted by their browser
 * (TrafficTracker), never here. The log call runs after the response, so pages aren't slowed down.
 */
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";

export function proxy(request, event) {
  const ua = request.headers.get("user-agent") || "";
  if (!ua || isbot(ua)) {
    const path = request.nextUrl.pathname;
    event.waitUntil(
      fetch(`${API}/analytics/bot`, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ ua: ua || "", path }),
        signal: AbortSignal.timeout(3000)
      }).catch(() => {})
    );
  }
  return NextResponse.next();
}

export const config = {
  // Pages plus robots.txt / sitemap.xml; skip Next.js assets, images and other static files
  matcher: ["/((?!_next/|api/|favicon\\.ico|icon\\.png|.*\\.(?:png|jpe?g|gif|webp|svg|ico|css|js|map|woff2?|ttf)$).*)"]
};
