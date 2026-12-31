"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { X, BookOpen, ExternalLink } from "lucide-react";
import YouTubePlayer from "@/components/shared/YouTubePlayer";
import { youtubeUrls } from "@/lib/youtube";

/**
 * Plays a video on SriKode in a pop-up instead of sending the reader to YouTube.
 * `guide` is the post this video belongs to, if any ({ slug, title }).
 */
export default function VideoPlayerModal({ video, guide, onClose }) {
  useEffect(() => {
    if (!video) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [video, onClose]);

  if (!video || typeof document === "undefined") return null;
  const isShort = Boolean(video.isShort);
  const { watch } = youtubeUrls(video.youtubeId, isShort);

  return createPortal(
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      onClick={onClose}
    >
      <div className={`w-full ${isShort ? "max-w-[360px]" : "max-w-4xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="line-clamp-2 text-sm font-bold text-white sm:text-base">{video.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close video"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
          >
            <X size={18} />
          </button>
        </div>

        <YouTubePlayer id={video.youtubeId} isShort={isShort} title={video.title} autoplay className="border-white/10" />

        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {guide && (
            <Link
              href={`/blog/${guide.slug}`}
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-full bg-sk-primary px-4 py-2 text-xs font-bold text-white transition hover:bg-sk-primary-hover"
            >
              <BookOpen size={13} />
              Read the full guide
            </Link>
          )}
          <a
            href={watch}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <ExternalLink size={13} />
            Watch on YouTube
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
}
