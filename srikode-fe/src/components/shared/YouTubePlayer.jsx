import { youtubeUrls } from "@/lib/youtube";

/**
 * A YouTube player that fits the video: Shorts get a tall, phone-shaped player,
 * normal videos a wide one. Loads only when scrolled near.
 */
export default function YouTubePlayer({ id, isShort = false, title = "YouTube video", autoplay = false, className = "" }) {
  if (!id) return null;
  const { embed } = youtubeUrls(id, isShort);
  const src = autoplay ? `${embed}&autoplay=1` : embed;

  return (
    <div
      className={`overflow-hidden rounded-xl border border-sk-border bg-black ${isShort ? "mx-auto w-full max-w-[340px]" : "w-full"} ${className}`}
    >
      <div className={`relative ${isShort ? "aspect-9/16" : "aspect-video"}`}>
        <iframe
          src={src}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      </div>
    </div>
  );
}
