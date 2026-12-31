"use client";

import { useCallback, useState } from "react";
import Image from "next/image";
import { Play, Clock, Eye, BookOpen } from "lucide-react";
import VideoPlayerModal from "./VideoPlayerModal";

/** Wide card for normal videos. Opens the player on SriKode. */
function VideoCard({ video, guide, onPlay }) {
  const views = video.views || video.viewCount || "0";
  return (
    <button
      type="button"
      onClick={() => onPlay(video)}
      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-sk-border bg-sk-bg-card text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
    >
      <div className="relative aspect-video w-full overflow-hidden">
        <Image
          src={video.thumbnail || "/placeholder-banner.webp"}
          alt={video.title}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-sk-primary text-white shadow-lg">
            <Play size={22} fill="white" />
          </div>
        </div>
        {video.duration && (
          <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-medium text-white">{video.duration}</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-sk-text transition-colors group-hover:text-sk-primary">{video.title}</h3>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-sk-text-faint">
          <span className="flex items-center gap-1"><Eye size={12} />{views} views</span>
          {video.duration && <span className="flex items-center gap-1"><Clock size={12} />{video.duration}</span>}
          {guide && <span className="flex items-center gap-1 font-semibold text-sk-primary"><BookOpen size={12} />Has a guide</span>}
        </div>
      </div>
    </button>
  );
}

/** Tall card for Shorts, like on a phone. */
function ShortCard({ video, guide, onPlay }) {
  return (
    <button
      type="button"
      onClick={() => onPlay(video)}
      className="group relative flex w-40 shrink-0 cursor-pointer snap-start flex-col overflow-hidden rounded-2xl border border-sk-border bg-black text-left shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md sm:w-44"
    >
      <div className="relative aspect-9/16 w-full overflow-hidden">
        <Image
          src={video.thumbnail || "/placeholder-banner.webp"}
          alt={video.title}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="180px"
        />
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/10 to-transparent" />
        <span className="absolute left-2 top-2 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Short</span>
        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3 className="line-clamp-3 text-xs font-bold leading-snug text-white">{video.title}</h3>
          {guide && (
            <span className="mt-1.5 flex items-center gap-1 text-[10px] font-semibold text-blue-200"><BookOpen size={10} />Has a guide</span>
          )}
        </div>
      </div>
    </button>
  );
}

/**
 * The Videos page list: Shorts in their own row, then normal videos.
 * Everything plays on SriKode; `guides` maps a YouTube id to the post it belongs to.
 */
export default function VideoFilter({ videos = [], guides = {} }) {
  const [playing, setPlaying] = useState(null);
  const close = useCallback(() => setPlaying(null), []);

  const shorts = videos.filter((v) => v.isShort);
  const longVideos = videos.filter((v) => !v.isShort);
  const guideFor = (v) => guides[v.youtubeId] || null;

  return (
    <>
      {shorts.length > 0 && (
        <section className="mb-10">
          <div className="mb-4 flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-red-600" />
            <h2 className="text-base font-bold uppercase tracking-widest text-sk-text">Shorts</h2>
            <span className="text-xs text-sk-text-faint">{shorts.length}</span>
          </div>
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
            {shorts.map((v) => (
              <ShortCard key={v._id || v.youtubeId} video={v} guide={guideFor(v)} onPlay={setPlaying} />
            ))}
          </div>
        </section>
      )}

      {longVideos.length > 0 && (
        <section>
          {shorts.length > 0 && (
            <div className="mb-4 flex items-center gap-3">
              <span className="h-5 w-1 rounded-full bg-sk-primary" />
              <h2 className="text-base font-bold uppercase tracking-widest text-sk-text">Videos</h2>
              <span className="text-xs text-sk-text-faint">{longVideos.length}</span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {longVideos.map((v) => (
              <VideoCard key={v._id || v.youtubeId} video={v} guide={guideFor(v)} onPlay={setPlaying} />
            ))}
          </div>
        </section>
      )}

      {videos.length === 0 && <p className="py-10 text-center text-sm text-sk-text-faint">No videos yet. New ones show up here after they&apos;re synced in the admin.</p>}

      <VideoPlayerModal video={playing} guide={playing ? guideFor(playing) : null} onClose={close} />
    </>
  );
}
