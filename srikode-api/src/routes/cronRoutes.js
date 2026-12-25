import express from "express";
import crypto from "crypto";
import { CRON_SECRET } from "../config/envConfig.js";
import { checkScheduledBlogs } from "../services/scheduleService.js";
import { processPendingShares } from "../services/social/index.js";
import { processEmailOutbox, queueDueRoundups } from "../services/emailOutbox.js";
import logger from "../config/logger.js";

const router = express.Router();

// Vercel Cron sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set in the project env
const isCronAuthorized = (req) => {
  if (!CRON_SECRET) return false;
  const given = Buffer.from(req.headers.authorization || "");
  const expected = Buffer.from(`Bearer ${CRON_SECRET}`);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

/**
 * @swagger
 * /cron/publish:
 *   get:
 *     summary: Daily job at 10:05 AM IST - publish due posts and send their social shares
 *     description: Vercel has no always-on process, so this makes sure the day's post and its shares go out on time even with no site traffic. Requires "Authorization Bearer CRON_SECRET".
 *     tags: [Social]
 *     responses:
 *       200:
 *         description: "{ shares: { posted, failed } }"
 *       401:
 *         description: Missing or wrong cron secret
 */
router.get("/publish", async (req, res) => {
  if (!isCronAuthorized(req)) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  try {
    await checkScheduledBlogs({ force: true });
    // Weekly roundup on Mondays, monthly on the 1st (when switched on in the admin)
    const roundups = await queueDueRoundups().catch((err) => ({ error: err.message }));
    // Daily digest + any emails held back yesterday by the quota (the UTC day has reset by now)
    const emails = await processEmailOutbox().catch((err) => ({ error: err.message }));
    const shares = await processPendingShares({ timeBudgetMs: 45000 });
    return res.status(200).json({ success: true, roundups, emails, shares });
  } catch (error) {
    logger.error(`Cron publish error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Publish run failed." });
  }
});

export default router;
