"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Route } from "lucide-react";
import Container from "@/components/shared/Container";
import { useReadSlugs } from "@/lib/reader";
import useIsClient from "@/lib/useIsClient";

function PathCard({ path, read }) {
  const done = path.posts.filter((p) => read.includes(p.slug)).length;
  const total = path.posts.length;
  const next = path.posts.find((p) => !read.includes(p.slug)) || path.posts[0];
  const finished = done === total;
  const action = finished ? "Read again" : done ? "Continue" : "Start";

  return (
    <div className="group flex w-[80%] shrink-0 snap-start flex-col overflow-hidden rounded-xl border border-sk-border bg-sk-bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:w-auto">
      {/* Picture strip: the first posts of the path */}
      <div className="relative flex h-20 overflow-hidden">
        {path.posts.slice(0, 3).map((p) => (
          <span key={p.slug} className="relative flex-1">
            <Image src={p.coverImage || "/placeholder-banner.webp"} alt="" fill sizes="120px" className="object-cover" />
          </span>
        ))}
        <span className="absolute inset-0 bg-linear-to-t from-black/70 to-black/10" />
        <span className="absolute bottom-2 left-3 text-sm font-black uppercase tracking-wider text-white drop-shadow">{path.category}</span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-sk-text-muted">
          {total} posts, in order{finished && <span className="font-semibold text-emerald-600 dark:text-emerald-400"> · finished 🎉</span>}
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sk-border-strong">
            <span className="block h-full rounded-full bg-sk-primary transition-all" style={{ width: `${(done / total) * 100}%` }} />
          </span>
          <span className="text-[11px] font-semibold tabular-nums text-sk-text-faint">
            {done}/{total}
          </span>
        </div>

        <p className="mt-3 text-[10px] font-bold uppercase tracking-widest text-sk-text-faint">{finished ? "Start with" : done ? "Up next" : "First post"}</p>
        <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-sk-text">{next.title}</p>

        <div className="mt-auto pt-4">
          <Link
            href={`/blog/${next.slug}`}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-sk-border bg-sk-bg-subtle/60 py-2 text-xs font-semibold text-sk-text transition hover:border-sk-primary hover:bg-sk-primary hover:text-white"
          >
            {done > 0 && !finished && <CheckCircle2 size={13} />} {action} <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Learning paths: a category's posts read in order, with ticks for the ones finished (kept in this browser). */
export default function LearningPaths({ paths = [] }) {
  const read = useReadSlugs();
  const ready = useIsClient();
  if (paths.length === 0) return null;

  return (
    <section className="border-t border-sk-border py-8 sm:py-14">
      <Container>
        <div className="mb-4 sm:mb-6 flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="h-5 w-1 rounded-full bg-sk-primary" />
              <h2 className="text-base font-bold uppercase tracking-widest text-sk-text sm:text-lg">Learning paths</h2>
            </div>
            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-sk-text-muted">
              <Route size={14} className="mt-0.5 shrink-0 text-sk-primary" /> Follow a topic from the first post to the last. Your progress is saved on this device.
            </p>
          </div>
        </div>

        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:gap-4 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {paths.map((p) => (
            <PathCard key={p.slug} path={p} read={ready ? read : []} />
          ))}
        </div>
      </Container>
    </section>
  );
}
