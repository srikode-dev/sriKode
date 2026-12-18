import rateLimit from "express-rate-limit";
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

// Global rate limiter for the entire API
// Allows 100 requests per 15 minutes per IP (verified admins are exempt)
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  skip: isVerifiedAdmin,
  message: {
    success: false,
    message: "Too many requests from this IP, please try again after 15 minutes.",
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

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
