import dotenv from "dotenv";
import crypto from "node:crypto";
dotenv.config();

export const PORT = process.env.PORT || 5000;
export const NODE_ENV = process.env.NODE_ENV || "development";
export const API_VERSION = process.env.API_VERSION || "v1";

// database
export const MONGO_URI = process.env.MONGO_URI;

// auth
export const JWT_SECRET = process.env.JWT_SECRET;

// On the live server, refuse to start without the essentials, instead of running with weak or missing keys
if ((process.env.NODE_ENV || "development") === "production") {
  const missing = ["JWT_SECRET", "MONGO_URI"].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

// Key for signed links (previews, newsletter preferences) and the daily visitor hash. On a
// local machine without JWT_SECRET it's a random value per run, never a fixed, guessable string.
export const SIGNING_SECRET = JWT_SECRET || crypto.randomBytes(32).toString("hex");

// cors
export const CLIENT_URLS = process.env.CLIENT_URLS?.split(",") || [];

// imagekit
export const IMAGEKIT_PUBLIC_KEY = process.env.IMAGEKIT_PUBLIC_KEY;
export const IMAGEKIT_PRIVATE_KEY = process.env.IMAGEKIT_PRIVATE_KEY;
export const IMAGEKIT_URL_ENDPOINT = process.env.IMAGEKIT_URL_ENDPOINT;

// resend
export const RESEND_API_KEY = process.env.RESEND_API_KEY;
export const RESEND_FROM_EMAIL = process.env.RESEND_FROM_EMAIL;
export const APP_NAME = process.env.APP_NAME;
export const APP_URL = process.env.APP_URL;
// Public address of this API (used in email preference / unsubscribe links)
export const API_PUBLIC_URL = process.env.API_PUBLIC_URL || "https://sri-kode.vercel.app";
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL;

// youtube
export const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
export const YOUTUBE_CHANNEL_ID = process.env.YOUTUBE_CHANNEL_ID;
// Vercel Cron (daily publish + social shares)
export const CRON_SECRET = process.env.CRON_SECRET;
// Shared with the website's server: only it may log bot visits (same value as BOT_LOG_SECRET on the website)
export const BOT_LOG_SECRET = process.env.BOT_LOG_SECRET;
