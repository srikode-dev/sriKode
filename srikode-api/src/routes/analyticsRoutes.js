import express from "express";
import { getAdminAnalytics } from "../controllers/analyticsController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";

const router = express.Router();

// Protect all routes with auth & admin authorization
router.use(isAuthenticated, authorizeRoles("admin"));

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
