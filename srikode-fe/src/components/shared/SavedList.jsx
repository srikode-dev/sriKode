"use client";

import Image from "next/image";
import Link from "next/link";
import { Bookmark, CheckCircle2, X } from "lucide-react";
import { useSaved, useReadSlugs, toggleSaved } from "@/lib/reader";
import useIsClient from "@/lib/useIsClient";

/** The reader's saved posts (from this browser), newest first. */
export default function SavedList() {
  const saved = useSaved();
  const read = useReadSlugs();
  const ready = useIsClient();

  if (!ready) return <div className="h-40 animate-pulse rounded-2xl bg-sk-bg-subtle" />;

  if (saved.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-sk-border-strong p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sk-primary-light text-sk-primary">
          <Bookmark size={20} />
        </span>
        <p className="mt-4 font-bold text-sk-text">Nothing saved yet</p>
        <p className="mt-1 text-sm text-sk-text-muted">Tap the bookmark on any post to keep it here for later. It stays on this device.</p>
        <Link href="/blogs" className="mt-5 inline-block rounded-full bg-sk-primary px-5 py-2 text-sm font-semibold text-white hover:bg-sk-primary-hover">
          Browse posts
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-4 text-sm text-sk-text-muted">
        {saved.length} saved {saved.length === 1 ? "post" : "posts"} · kept on this device only.
      </p>
      <ul className="space-y-3">
        {saved.map((p) => (
          <li key={p.slug} className="group relative flex items-center gap-3 rounded-xl border border-sk-border bg-sk-bg-card p-2.5 shadow-sm transition hover:border-sk-primary/50">
            <Link href={`/blog/${p.slug}`} className="flex min-w-0 flex-1 items-center gap-3">
              <span className="relative aspect-4/3 w-24 shrink-0 overflow-hidden rounded-lg sm:w-32">
                <Image src={p.coverImage || "/placeholder-banner.webp"} alt="" fill sizes="128px" className="object-cover" />
              </span>
              <span className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-sk-primary">{p.category}</span>
                <span className="line-clamp-2 text-sm font-bold text-sk-text group-hover:text-sk-primary">{p.title}</span>
                <span className="mt-1 flex items-center gap-2 text-[11px] text-sk-text-faint">
                  {p.readingTime}
                  {read.includes(p.slug) && (
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 size={12} /> Read
                    </span>
                  )}
                </span>
              </span>
            </Link>
            <button
              type="button"
              onClick={() => toggleSaved(p)}
              aria-label={`Remove “${p.title}” from saved`}
              className="shrink-0 rounded-full p-2 text-sk-text-faint transition hover:bg-red-500/10 hover:text-red-500"
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
