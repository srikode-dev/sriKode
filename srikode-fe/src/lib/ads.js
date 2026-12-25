import { adsenseFrom } from "./api";

/**
 * The newer ad spots (between posts, beside the post, end of post, middle of long posts, above the
 * footer). Unlike the original spots they show nothing until set up in the admin: an AdSense ad unit
 * for the spot, or a sponsor picked for exactly that spot ("All placements" sponsors don't fill them).
 * Returns what the spot should show, or null to leave it out.
 */
export function adSpot(cms, key) {
  const ads = adsenseFrom(cms);
  if (ads.enabled && ads.slots?.[key]) return { adClient: ads.client, adSlot: ads.slots[key] };
  const s = (cms?.sponsors || []).find((sp) => sp.isActive && sp.slot === key);
  if (!s) return null;
  return {
    sponsor: {
      title: s.title,
      desc: s.description || "",
      badge: s.badge || "Sponsored",
      cta: s.ctaText || "Learn more",
      link: s.targetUrl || "#",
      image: s.imageUrl || "",
    },
  };
}

/** Words in a post's content blocks (used to give only long posts a second ad). */
export function wordCount(content = []) {
  let text = "";
  for (const b of content || []) {
    if (b.text) text += ` ${b.text}`;
    if (Array.isArray(b.items)) text += ` ${b.items.join(" ")}`;
  }
  return text.split(/\s+/).filter(Boolean).length;
}

/** Posts with at least this many words get the middle-of-post ad. */
export const LONG_POST_WORDS = 1500;
