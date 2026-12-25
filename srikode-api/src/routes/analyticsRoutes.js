import express from "express";
import { getAdminAnalytics, getBadges } from "../controllers/analyticsController.js";
import { recordHit, recordEngagement, recordBotHit, getTraffic } from "../controllers/trafficController.js";
import { beaconLimiter } from "../middlewares/rateLimiter.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";

const router = express.Router();

// --- PUBLIC: traffic beacons (sent as text/plain so the browser needs no CORS preflight) ---
const beaconBody = express.text({ type: "text/plain", limit: "4kb" });

/**
 * @swagger
 * /analytics/hit:
 *   post:
 *     summary: Count a real page view (sent by the reader's browser after a few seconds on the page)
 *     tags: [Analytics]
 *     requestBody:
 *       content:
 *         text/plain:
 *           schema: { type: string, example: '{"path":"/blog/my-post","referrer":"https://www.google.com/","landing":true}' }
 *     responses:
 *       204: { description: Recorded (or ignored as a bot / repeat view) }
 * /analytics/engage:
 *   post:
 *     summary: Update time on page and scroll depth when the reader leaves
 *     tags: [Analytics]
 *     requestBody:
 *       content:
 *         text/plain:
 *           schema: { type: string, example: '{"path":"/blog/my-post","seconds":95,"scroll":80}' }
 *     responses:
 *       204: { description: Recorded }
 * /analytics/bot:
 *   post:
 *     summary: Log a page request from a bot/crawler (called by the website's server)
 *     tags: [Analytics]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { ua: { type: string }, path: { type: string } } }
 *     responses:
 *       204: { description: Recorded }
 */
router.post("/hit", beaconLimiter, beaconBody, recordHit);
router.post("/engage", beaconLimiter, beaconBody, recordEngagement);
router.post("/bot", beaconBody, recordBotHit);

// Protect all routes below with auth & admin authorization
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * /analytics/traffic:
 *   get:
 *     summary: Real readers vs bots (visitors, views, engagement, sources, devices, bot breakdown)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: days, schema: { type: integer, default: 30 } }
 *     responses:
 *       200: { description: Traffic report }
 */
router.get("/traffic", getTraffic);

/**
 * @swagger
 * /analytics/badges:
 *   get:
 *     summary: Pending comments and unread messages (sidebar badges)
 *     tags: [Analytics]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: "{ pendingComments, unreadContacts }" }
 */
router.get("/badges", getBadges);

/**
 * @swagger
 * /analytics:
 *   get:
 *     summary: Get admin dashboard analytics
 *     description: Aggregates total/published/draft blogs, views, comments, unread contacts, popular posts, category stats, country views, and recent activity.
 *     tags: [Analytics]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Aggregated dashboard analytics
 *       401:
 *         description: Unauthorized
 */
router.get("/", getAdminAnalytics);

export default router;
