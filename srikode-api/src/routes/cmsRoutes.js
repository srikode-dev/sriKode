import express from "express";
import { getCmsConfig, updateCmsConfig } from "../controllers/cmsController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";

const router = express.Router();

/**
 * @swagger
 * /cms:
 *   get:
 *     summary: Get CMS site configuration
 *     description: Returns site sections, sponsors, theme settings, and live computed stats.
 *     tags: [CMS]
 *     responses:
 *       200:
 *         description: Current CMS configuration and live stats
 */
router.get("/", getCmsConfig);

/**
 * @swagger
 * /cms:
 *   put:
 *     summary: Update CMS site configuration
 *     tags: [CMS]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               useRealtimeStats: { type: boolean }
 *               stats: { type: array, items: { type: object } }
 *               sponsors: { type: array, items: { type: object } }
 *               socialCard: { type: object }
 *               newsletter: { type: object }
 *               about: { type: object }
 *               contact: { type: object }
 *               theme: { type: object }
 *     responses:
 *       200:
 *         description: CMS configuration saved
 *       401:
 *         description: Unauthorized
 */
router.put("/", isAuthenticated, authorizeRoles("admin"), updateCmsConfig);

export default router;
