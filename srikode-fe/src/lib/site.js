// The public address of the site. Set NEXT_PUBLIC_SITE_URL on Vercel when the domain
// changes (e.g. https://srikode.in); everything that builds absolute links reads it from here.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://srikode.srikantsahu.in").replace(/\/+$/, "");
export const SITE_HOST = new URL(SITE_URL).host;
