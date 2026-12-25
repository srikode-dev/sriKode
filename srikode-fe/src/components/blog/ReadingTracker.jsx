"use client";

import { useEffect } from "react";
import { rememberReading, forgetReading, markRead } from "@/lib/reader";

/**
 * Remembers how far the reader got (for "Pick up where you left off" on the home page)
 * and marks the post as read near the end (for learning-path ticks). Kept in their browser.
 */
export default function ReadingTracker({ post }) {
  useEffect(() => {
    let last = 0;
    let done = false;
    // From the top of the post to the end of its text (not the comments below)
    const article = document.querySelector("article") || document.body;
    const end = document.getElementById("sk-article-end");

    const check = () => {
      if (done) return;
      const start = article.getBoundingClientRect().top + window.scrollY;
      const stop = end ? end.getBoundingClientRect().top + window.scrollY : start + article.offsetHeight;
      const seen = window.scrollY + window.innerHeight - start;
      const pct = stop > start ? Math.min(100, Math.max(0, (seen / (stop - start)) * 100)) : 100;
      if (pct >= 85) {
        done = true;
        markRead(post.slug);
        forgetReading(post.slug);
        return;
      }
      // Save now and then while they read, once they're properly into it
      if (pct >= 8 && Math.abs(pct - last) >= 5) {
        last = pct;
        rememberReading(post, pct);
      }
    };

    const onScroll = () => requestAnimationFrame(check);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [post]);

  return null;
}
