"use client";

import Link from "next/link";
import { CheckCircle2, Circle, Route, ArrowRight } from "lucide-react";
import { useReadSlugs } from "@/lib/reader";
import useIsClient from "@/lib/useIsClient";

/** Where this post sits in its learning path, with ticks for posts already read and the next one. */
export default function PathNav({ path, slug }) {
  const read = useReadSlugs();
  const ready = useIsClient();
  const at = path.posts.findIndex((p) => p.slug === slug);
  const next = path.posts[at + 1];
  const isRead = (s) => ready && (read.includes(s) || s === slug);

  return (
    <aside aria-label={`${path.category} learning path`} className="my-8 overflow-hidden rounded-2xl border border-sk-border bg-sk-bg-card">
      <div className="flex items-center gap-2 border-b border-sk-border bg-sk-primary-light/40 px-4 py-3">
        <Route size={16} className="text-sk-primary" />
        <p className="text-sm font-bold text-sk-text">
          {path.category} path <span className="font-semibold text-sk-text-muted">· part {at + 1} of {path.posts.length}</span>
        </p>
      </div>
      <ol className="max-h-64 overflow-y-auto px-2 py-2">
        {path.posts.map((p, i) => (
          <li key={p.slug}>
            <Link
              href={`/blog/${p.slug}`}
              aria-current={p.slug === slug ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition ${
                p.slug === slug ? "bg-sk-primary-light/60 font-bold text-sk-primary" : "text-sk-text-muted hover:bg-sk-bg-subtle hover:text-sk-text"
              }`}
            >
              {isRead(p.slug) ? <CheckCircle2 size={15} className="shrink-0 text-emerald-500" /> : <Circle size={15} className="shrink-0 text-sk-text-faint" />}
              <span className="w-5 shrink-0 text-xs tabular-nums text-sk-text-faint">{i + 1}.</span>
              <span className="line-clamp-1">{p.title}</span>
            </Link>
          </li>
        ))}
      </ol>
      {next && (
        <Link
          href={`/blog/${next.slug}`}
          className="flex items-center justify-between gap-3 border-t border-sk-border px-4 py-3 text-sm font-semibold text-sk-text transition hover:bg-sk-primary hover:text-white"
        >
          <span className="line-clamp-1">Next in the path: {next.title}</span>
          <ArrowRight size={15} className="shrink-0" />
        </Link>
      )}
    </aside>
  );
}
