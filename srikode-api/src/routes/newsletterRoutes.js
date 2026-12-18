import express from "express";
import {
  subscribe,
  unsubscribe,
  getAllSubscribersAdmin,
  deleteSubscriberAdmin
} from "../controllers/newsletterController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";

const router = express.Router();

// --- PUBLIC ROUTES ---

/**
 * @swagger
 * /newsletter/subscribe:
 *   post:
 *     summary: Subscribe to the newsletter
 *     tags: [Newsletter]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email: { type: string, format: email, example: "reader@example.com" }
 *     responses:
 *       201:
 *         description: Subscribed successfully
 *       200:
 *         description: Already subscribed or reactivated
 *       400:
 *         description: Invalid or missing email
 */
router.post("/subscribe", subscribe);

/**
 * @swagger
 * /newsletter/unsubscribe:
 *   get:
 *     summary: Unsubscribe from the newsletter
 *     tags: [Newsletter]
 *     parameters:
 *       - in: query
 *         name: email
 *         required: true
 *         schema: { type: string, format: email }
 *     responses:
 *       200:
 *         description: Unsubscribed successfully
 *       400:
 *         description: Email query parameter is required
 */
router.get("/unsubscribe", unsubscribe);

// --- ADMIN ROUTES ---
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * /newsletter/admin/all:
 *   get:
 *     summary: List all newsletter subscribers (admin)
 *     tags: [Newsletter]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of subscribers
 */
router.get("/admin/all", getAllSubscribersAdmin);

/**
 * @swagger
 * /newsletter/admin/delete/{id}:
 *   delete:
 *     summary: Delete a subscriber
 *     tags: [Newsletter]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Subscriber removed
 *       404:
 *         description: Subscriber not found
 */
router.delete("/admin/delete/:id", deleteSubscriberAdmin);

export default router;
