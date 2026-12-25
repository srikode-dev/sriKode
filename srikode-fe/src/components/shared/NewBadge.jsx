"use client";

import usePageTime from "@/lib/usePageTime";

const WEEK = 7 * 864e5;

/** "New" on posts from the last 7 days (worked out in the browser, so cached pages stay right). */
export default function NewBadge({ date, className = "" }) {
  const now = usePageTime();
  if (!now || !date) return null;
  const age = now - new Date(date).getTime();
  if (!(age >= 0 && age < WEEK)) return null;
  return (
    <span className={`rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 ${className}`}>
      New
    </span>
  );
}
