import { rateLimit } from "express-rate-limit";
import jwt from "jsonwebtoken";
import { JWT_SECRET } from "../config/envConfig.js";

// Requests carrying a valid admin JWT skip the public limit, so bulk admin work
// (e.g. importing 30 blogs with AI images, ~75 requests) is not blocked midway.
const isVerifiedAdmin = (req) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ") || !JWT_SECRET) return false;
  try {
    return jwt.verify(header.slice(7), JWT_SECRET)?.role === "admin";
  } catch {
    return false;
  }
};

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
// Traffic beacons have their own limiter; bot logging comes from the website's own server
const isBeacon = (req) => (req.originalUrl || "").includes("/analytics/hit") || (req.originalUrl || "").includes("/analytics/engage") || (req.originalUrl || "").includes("/analytics/bot");

const limiter = (windowMinutes, max, message, extra = {}) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    max,
    message: { success: false, message },
    standardHeaders: true,
    legacyHeaders: false,
    ...extra
  });

// Writes (POST/PUT/DELETE...) from one IP: 100 per 15 minutes (verified admins are exempt)
export const globalLimiter = limiter(15, 100, "Too many requests from this IP, please try again after 15 minutes.", {
  skip: (req) => READ_METHODS.has(req.method) || isBeacon(req) || isVerifiedAdmin(req)
});

// Reads are looser: the website's own server fetches pages from a few shared Vercel IPs,
// so a tight per-IP limit would end up blocking real readers.
export const readLimiter = limiter(15, 1500, "Too many requests from this IP, please try again after 15 minutes.", {
  skip: (req) => !READ_METHODS.has(req.method) || isVerifiedAdmin(req)
});

// Admin login: 5 wrong passwords per 15 minutes per IP (successful logins don't count)
export const loginLimiter = limiter(15, 5, "Too many failed login attempts. Please wait 15 minutes and try again.", {
  skipSuccessfulRequests: true
});

// Page-view beacons: generous, a reader may open many pages
export const beaconLimiter = limiter(15, 300, "Too many requests.");

// Public forms
export const commentLimiter = limiter(10, 5, "You're commenting too fast. Please wait a few minutes.");
export const voteLimiter = limiter(60, 30, "Thanks! You've sent a lot of votes, please try again later.");
export const newsletterLimiter = limiter(60, 5, "Too many sign-up attempts. Please try again later.");

// Specific rate limiter for contact form submissions
// Allows 3 submissions per 60 minutes per IP
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 60 minutes
  max: 3, // Limit each IP to 3 requests per `window`
  message: {
    success: false,
    message: "You have submitted too many contact requests. Please try again later.",
  },
  standardHeaders: true,
  legacyHeaders: false,
});
