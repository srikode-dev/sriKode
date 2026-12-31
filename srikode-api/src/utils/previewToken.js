import crypto from "crypto";
import { SIGNING_SECRET } from "../config/envConfig.js";

// Signed, expiring links that let the admin preview an unpublished post on the website.
// Before this, "?preview=true" showed any draft or scheduled post to anyone.
export const PREVIEW_HOURS = 72;

const key = () => crypto.createHash("sha256").update(`post-preview:${SIGNING_SECRET}`).digest();
const sign = (id, exp) => crypto.createHmac("sha256", key()).update(`${id}.${exp}`).digest("base64url").slice(0, 32);

/** Token for one post, valid for PREVIEW_HOURS. */
export function makePreviewToken(id, hours = PREVIEW_HOURS) {
  const exp = Math.floor(Date.now() / 1000) + hours * 3600;
  return `${exp}.${sign(String(id), exp)}`;
}

/** True when the token was made for this post and hasn't expired. */
export function checkPreviewToken(id, token) {
  const [exp, sig] = String(token || "").split(".");
  if (!/^\d+$/.test(exp || "") || !sig || Number(exp) < Date.now() / 1000) return false;
  const expected = Buffer.from(sign(String(id), exp));
  const given = Buffer.from(sig);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

/** Adds previewToken to an unpublished post (plain object or document). */
export function withPreviewToken(blog) {
  if (!blog) return blog;
  const obj = typeof blog.toObject === "function" ? blog.toObject() : { ...blog };
  if (!obj.isPublished) obj.previewToken = makePreviewToken(obj._id);
  return obj;
}
