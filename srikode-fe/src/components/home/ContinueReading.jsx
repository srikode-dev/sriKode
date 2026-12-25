"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, X } from "lucide-react";
import Container from "@/components/shared/Container";
import { useReading, forgetReading } from "@/lib/reader";
import usePageTime from "@/lib/usePageTime";

const TWO_WEEKS = 14 * 864e5;

/** "Pick up where you left off": the post this reader stopped part-way through (from this browser). */
export default function ContinueReading() {
  const reading = useReading();
  const now = usePageTime();
  if (!now || !reading?.slug || now - (reading.at || 0) > TWO_WEEKS) return null;
  const pct = Math.min(95, Math.max(5, reading.progress || 0));

  return (
    <div className="pt-4">
      <Container>
        <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl border border-sk-border bg-sk-bg-card p-2.5 pr-10 shadow-sm sm:p-3 sm:pr-12">
          <Link href={`/blog/${reading.slug}`} className="group flex min-w-0 flex-1 items-center gap-3">
            <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg sm:h-14 sm:w-20">
              <Image src={reading.coverImage || "/placeholder-banner.webp"} alt="" fill sizes="80px" className="object-cover" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-sk-primary">Pick up where you left off</span>
              <span className="line-clamp-1 text-sm font-bold text-sk-text group-hover:text-sk-primary">{reading.title}</span>
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1 w-full max-w-40 overflow-hidden rounded-full bg-sk-border-strong">
                  <span className="block h-full rounded-full bg-sk-primary" style={{ width: `${pct}%` }} />
                </span>
                <span className="shrink-0 text-[10px] font-semibold text-sk-text-faint">{pct}% read</span>
              </span>
            </span>
            <span className="hidden items-center gap-1 rounded-full bg-sk-primary px-3.5 py-1.5 text-xs font-semibold text-white sm:flex">
              Continue <ArrowRight size={13} />
            </span>
          </Link>
          <button
            type="button"
            onClick={() => forgetReading(reading.slug)}
            aria-label="Dismiss"
            className="absolute right-2 top-2 rounded-full p-1.5 text-sk-text-faint transition hover:bg-sk-bg-subtle hover:text-sk-text"
          >
            <X size={14} />
          </button>
        </div>
      </Container>
    </div>
  );
}
