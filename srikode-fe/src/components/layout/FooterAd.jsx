"use client";

import { usePathname } from "next/navigation";
import AdSpot from "@/components/shared/AdSpot";

// No strip on pages about the site itself, on legal pages, or on posts (posts have their own spots)
const SKIP = ["/about", "/contact-us", "/privacy-policy", "/terms-of-service", "/cookie-policy", "/disclaimer", "/saved", "/blog/"];

/** The "above the footer" ad strip (set up in the admin; shows nothing until then). */
export default function FooterAd({ spot }) {
  const path = usePathname() || "/";
  if (!spot || SKIP.some((p) => path === p || (p.endsWith("/") && path.startsWith(p)))) return null;
  return <AdSpot spot={spot} variant="strip" />;
}
