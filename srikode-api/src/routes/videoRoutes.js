import express from "express";
import {
  getVisibleVideosPublic,
  getAllVideosAdmin,
  syncVideosAdmin,
  toggleVideoHidden
} from "../controllers/videoController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { validId } from "../middlewares/validId.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);

// --- PUBLIC ROUTES ---

/**
 * @swagger
 * /videos:
 *   get:
 *     summary: Get visible YouTube videos
 *     tags: [Videos]
 *     responses:
 *       200:
 *         description: List of non-hidden cached videos
 */
router.get("/", getVisibleVideosPublic);

// --- ADMIN ROUTES ---
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * /videos/admin/all:
 *   get:
 *     summary: List all cached videos (admin)
 *     tags: [Videos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of all videos including hidden ones
 */
router.get("/admin/all", getAllVideosAdmin);

/**
 * @swagger
 * /videos/admin/sync:
 *   post:
 *     summary: Sync videos from YouTube Data API
 *     tags: [Videos]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Sync completed successfully
 *       500:
 *         description: Sync failed
 */
router.post("/admin/sync", syncVideosAdmin);

/**
 * @swagger
 * /videos/admin/hide/{id}:
 *   put:
 *     summary: Toggle video visibility
 *     tags: [Videos]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [isHidden]
 *             properties:
 *               isHidden: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Video visibility updated
 *       404:
 *         description: Video not found
 */
router.put("/admin/hide/:id", toggleVideoHidden);

export default router;
