"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Counts real readers. A page view is sent only after the page has been open and visible for
 * a few seconds, from the reader's own browser, so crawlers (which mostly don't run JavaScript)
 * and quick bounces of automated tools aren't counted. When the reader leaves, time on page and
 * how far they scrolled are sent. No cookies, nothing stored on the device.
 */
const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
const COUNT_AFTER_MS = 3000;
let landingSent = false;

const post = (endpoint, data, { beacon = false } = {}) => {
  const body = JSON.stringify(data);
  try {
    if (beacon && navigator.sendBeacon) {
      navigator.sendBeacon(`${API}${endpoint}`, new Blob([body], { type: "text/plain" }));
      return;
    }
    fetch(`${API}${endpoint}`, {
      method: "POST",
      body,
      headers: { "Content-Type": "text/plain" },
      keepalive: true,
      credentials: "omit"
    }).catch(() => {});
  } catch {
    // tracking must never break the page
  }
};

export default function TrafficTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || typeof window === "undefined") return undefined;
    const params = new URLSearchParams(window.location.search);
    if (params.get("preview") === "true") return undefined; // admin previews aren't visits

    let visibleMs = 0;
    let visibleSince = document.visibilityState === "visible" ? Date.now() : null;
    let counted = false;
    let maxScroll = 0;
    let timer;

    const elapsed = () => visibleMs + (visibleSince ? Date.now() - visibleSince : 0);

    const count = () => {
      if (counted) return;
      counted = true;
      const landing = !landingSent;
      landingSent = true;
      post("/analytics/hit", {
        path: pathname,
        landing,
        referrer: landing ? document.referrer : "",
        utmSource: landing ? params.get("utm_source") || "" : "",
        utmMedium: landing ? params.get("utm_medium") || "" : "",
        webdriver: navigator.webdriver === true
      });
    };

    const schedule = () => {
      clearTimeout(timer);
      const wait = COUNT_AFTER_MS - elapsed();
      if (wait <= 0) count();
      else timer = setTimeout(count, wait);
    };

    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - window.innerHeight;
      const pct = total > 0 ? Math.round((window.scrollY / total) * 100) : 100;
      if (pct > maxScroll) maxScroll = Math.min(pct, 100);
    };

    const sendEngagement = () => {
      if (!counted) return;
      post("/analytics/engage", { path: pathname, seconds: Math.round(elapsed() / 1000), scroll: maxScroll }, { beacon: true });
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        if (visibleSince) visibleMs += Date.now() - visibleSince;
        visibleSince = null;
        clearTimeout(timer);
        sendEngagement();
      } else {
        visibleSince = Date.now();
        if (!counted) schedule();
      }
    };

    if (visibleSince) schedule();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", sendEngagement);

    return () => {
      // Moving to another page inside the site
      clearTimeout(timer);
      sendEngagement();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", sendEngagement);
    };
  }, [pathname]);

  return null;
}
