// Understands every kind of YouTube link people paste:
//   youtube.com/watch?v=ID   youtu.be/ID   youtube.com/shorts/ID
//   youtube.com/embed/ID     youtube.com/live/ID   m.youtube.com/...
// Anything that isn't really YouTube returns null, so it is never embedded.

const ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"]);

export function parseYouTube(input) {
  if (!input || typeof input !== "string") return null;
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();
  let id = "";
  let isShort = false;

  if (host === "youtu.be") {
    id = url.pathname.split("/")[1] || "";
  } else if (HOSTS.has(host)) {
    const [, first, second] = url.pathname.split("/");
    if (first === "watch") id = url.searchParams.get("v") || "";
    else if (first === "shorts") {
      id = second || "";
      isShort = true;
    } else if (first === "embed" || first === "live" || first === "v") id = second || "";
  }

  if (!ID.test(id)) return null;
  return { id, isShort, ...youtubeUrls(id, isShort) };
}

/** Links for a known video id. The embed uses YouTube's privacy-friendly address. */
export function youtubeUrls(id, isShort = false) {
  return {
    embed: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
    watch: isShort ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}`,
  };
}
