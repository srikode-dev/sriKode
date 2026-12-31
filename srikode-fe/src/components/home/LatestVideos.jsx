"use client";

import Image from "next/image";
import { Play, Clock, Eye } from "lucide-react";
import { useCallback, useState } from "react";
import Container from "@/components/shared/Container";
import VideoPlayerModal from "@/components/videos/VideoPlayerModal";

function VideoCard({ video, onPlay }) {
  const views = video.views || video.viewCount || "0";
  const category = video.category || "YouTube";

  return (
    <button
      type="button"
      onClick={() => onPlay(video)}
      className="group flex w-full cursor-pointer flex-col text-left overflow-hidden rounded-xl border border-(--sk-border) bg-(--sk-bg-card) shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
    >
      {/* Thumbnail */}
      <div className="relative aspect-video overflow-hidden">
        <Image
          src={video.thumbnail || "/placeholder-banner.webp"}
          alt={video.title}
          fill
          className="object-cover transition-transform duration-500 group-hover:scale-105"
          sizes="(max-width: 768px) 100vw, 33vw"
        />
        {/* Play overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity duration-300 group-hover:opacity-100">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-red-600 text-white shadow-lg">
            <Play size={22} fill="white" />
          </div>
        </div>
        {/* Duration badge */}
        <span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-0.5 text-xs font-medium text-white">
          {video.duration}
        </span>
        {/* Category */}
        <span className="absolute left-3 top-3 rounded-full bg-red-600 px-3 py-1 text-[10px] font-semibold uppercase text-white">
          {category}
        </span>
      </div>

      {/* Info */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug text-(--sk-text) transition-colors group-hover:text-red-600 dark:group-hover:text-red-400">
          {video.title}
        </h3>
        <div className="mt-3 flex items-center gap-3 text-xs text-(--sk-text-faint)">
          <span className="flex items-center gap-1">
            <Eye size={12} />
            {views} views
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {video.duration}
          </span>
        </div>
      </div>
    </button>
  );
}

export default function LatestVideos({ videos = [], channelUrl }) {
  const [playing, setPlaying] = useState(null);
  const close = useCallback(() => setPlaying(null), []);
  if (!videos || videos.length === 0) return null;
  // Normal videos first; Shorts only fill in when there are not enough of them
  const shown = [...videos.filter((v) => !v.isShort), ...videos.filter((v) => v.isShort)].slice(0, videos.length);

  return (
    <section className="py-8 sm:py-14 bg-(--sk-bg-subtle) border-t border-(--sk-border)">
      <Container>
        {/* Heading */}
        <div className="mb-6 sm:mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="h-5 w-1 rounded-full bg-red-600" />
            <h2 className="text-lg font-bold uppercase tracking-widest text-(--sk-text)">
              Latest Videos
            </h2>
          </div>
          <a
            href={channelUrl || "https://www.youtube.com/@srikode"}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-full border border-(--sk-border-strong) px-4 py-1.5 text-xs font-semibold text-(--sk-text-muted) transition hover:border-red-500 hover:text-red-600 dark:hover:border-red-500 dark:hover:text-red-400"
          >
            <Play size={12} fill="currentColor" />
            View Channel
          </a>
        </div>

        {/* Grid */}
        {/* Phones: swipe sideways; larger screens: grid */}
        <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-3">
          {shown.map((video) => (
            <div key={video._id || video.id} className="flex w-[80%] shrink-0 snap-start sm:w-auto">
              <VideoCard video={video} onPlay={setPlaying} />
            </div>
          ))}
        </div>
      </Container>
      <VideoPlayerModal video={playing} onClose={close} />
    </section>
  );
}
