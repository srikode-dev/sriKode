import crypto from "crypto";
import { JWT_SECRET, API_PUBLIC_URL, API_VERSION } from "../config/envConfig.js";

// Signed per-email token, so a preferences link only works for the address it was sent to
export const newsletterToken = (email) =>
  crypto
    .createHmac("sha256", String(JWT_SECRET || "srikode-newsletter"))
    .update(`newsletter:${String(email).trim().toLowerCase()}`)
    .digest("base64url")
    .slice(0, 32);

export const verifyNewsletterToken = (email, token) => {
  if (!email || !token) return false;
  const a = Buffer.from(newsletterToken(email));
  const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const base = () => `${API_PUBLIC_URL.replace(/\/+$/, "")}/api/${API_VERSION}/newsletter`;
const qs = (email) => `e=${encodeURIComponent(email)}&t=${newsletterToken(email)}`;

/** Page where a subscriber can stop post emails, unsubscribe fully, or resume. */
export const preferencesUrl = (email) => `${base()}/preferences?${qs(email)}`;
/** RFC 8058 one-click target for the List-Unsubscribe header (Gmail / Yahoo "Unsubscribe" button). */
export const oneClickUrl = (email, scope) => `${base()}/one-click?${qs(email)}&scope=${scope}`;
