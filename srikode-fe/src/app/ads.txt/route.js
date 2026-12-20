import { getCmsConfig } from "@/lib/api";

/**
 * /ads.txt — tells ad buyers which ad accounts may sell space on this site.
 * Filled from the publisher ID saved in the admin (CMS → Google AdSense).
 * f08c47fec0942fa0 is Google's fixed certification ID for AdSense.
 */
export async function GET() {
  const id = (await getCmsConfig())?.adsense?.publisherId || "";
  const body = /^pub-\d{10,20}$/.test(id)
    ? `google.com, ${id}, DIRECT, f08c47fec0942fa0\n`
    : "# No ad network is authorised to sell ads on this site yet.\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400"
    }
  });
}
