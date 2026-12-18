import dotenv from "dotenv";
dotenv.config({ quiet: true });

import app from "./src/app.js";
import connectDb from "./src/config/db.js";
import logger from "./src/config/logger.js";
import apiTracker from "./src/config/apiTracker.js";
import { NODE_ENV, PORT } from "./src/config/envConfig.js";
import { checkScheduledBlogs } from "./src/services/scheduleService.js";
import { autofillMissingImages } from "./src/controllers/importTaskController.js";
import { processPendingShares } from "./src/services/social/index.js";

// Connect to MongoDB
connectDb();

if (process.env.VERCEL === "1") {
  // ─── Vercel Serverless ────────────────────────────────────────────────────
  // Vercel manages the HTTP lifecycle — app.listen() must NOT be called.
  // The exported app is wrapped automatically by @vercel/node.
  // (intentionally empty — export below handles it)
} else {
  // ─── Local Development ────────────────────────────────────────────────────
  app.listen(PORT, () => {
    logger.info("====================================");
    logger.info(`🚀 Server running on port ${PORT}`);
    logger.info(`🌍 Environment: ${NODE_ENV}`);
    logger.info("====================================");
    apiTracker(app);
  });

  // Long-running server: publish scheduled posts on time even with no traffic.
  // (On Vercel this is handled lazily by the blog routes middleware.)
  setInterval(() => checkScheduledBlogs({ force: true }), 60 * 1000);

  // Retry social shares that failed for a temporary reason (they wait 15-30 minutes between tries)
  setInterval(() => processPendingShares().catch((err) => logger.error(`Social share retry error: ${err.message}`)), 5 * 60 * 1000);

  // Fill missing blog images (earliest go-live first) every 30 minutes; it stops for the day once the
  // free Cloudflare quota is used up. On Vercel the daily cron in vercel.json does this instead.
  if (process.env.IMAGE_AUTOFILL_LOCAL !== "false") {
    const runAutofill = () => autofillMissingImages().catch((err) => logger.error(`Image autofill error: ${err.message}`));
    setTimeout(runAutofill, 60 * 1000);
    setInterval(runAutofill, 30 * 60 * 1000);
  }
}

export default app;
