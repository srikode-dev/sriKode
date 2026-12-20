import dotenv from "dotenv";
dotenv.config({ quiet: true });

import app from "./src/app.js";
import connectDb from "./src/config/db.js";
import logger from "./src/config/logger.js";
import apiTracker from "./src/config/apiTracker.js";
import { NODE_ENV, PORT } from "./src/config/envConfig.js";
import { checkScheduledBlogs } from "./src/services/scheduleService.js";
import { processPendingShares } from "./src/services/social/index.js";
import { processEmailOutbox } from "./src/services/emailOutbox.js";

// The real app. server.js loads this file and reports any start-up failure.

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

  // Email outbox: digests at their time, and emails the quota held back
  setInterval(() => processEmailOutbox().catch((err) => logger.error(`Email outbox error: ${err.message}`)), 5 * 60 * 1000);

}

export default app;
