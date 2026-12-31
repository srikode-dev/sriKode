import express from "express";
import {
  submitContact,
  getAllContactsAdmin,
  markContactAsRead,
  deleteContact
} from "../controllers/contactController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { contactLimiter } from "../middlewares/rateLimiter.js";
import { humanCheck } from "../middlewares/humanCheck.js";
import { validId } from "../middlewares/validId.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);

// --- PUBLIC ROUTES ---

/**
 * @swagger
 * /contact:
 *   post:
 *     summary: Submit a contact message
 *     description: Stores the message in MongoDB and sends an email notification to the admin (rate-limited).
 *     tags: [Contact]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, subject, message]
 *             properties:
 *               name: { type: string, example: "John Smith" }
 *               email: { type: string, format: email, example: "john@example.com" }
 *               subject: { type: string, example: "Collaboration" }
 *               message: { type: string, example: "Would love to work together." }
 *     responses:
 *       201:
 *         description: Message submitted successfully
 *       400:
 *         description: Missing required fields
 *       429:
 *         description: Too many requests
 */
router.post("/", contactLimiter, humanCheck("Thanks! Your message has been sent."), submitContact);

// --- ADMIN ROUTES ---
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * /contact/admin/all:
 *   get:
 *     summary: List all contact messages (admin)
 *     tags: [Contact]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of contact messages
 */
router.get("/admin/all", getAllContactsAdmin);

/**
 * @swagger
 * /contact/admin/read/{id}:
 *   put:
 *     summary: Mark contact message as read/unread
 *     tags: [Contact]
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
 *             required: [isRead]
 *             properties:
 *               isRead: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Read status updated
 *       404:
 *         description: Message not found
 */
router.put("/admin/read/:id", markContactAsRead);

/**
 * @swagger
 * /contact/admin/delete/{id}:
 *   delete:
 *     summary: Delete a contact message
 *     tags: [Contact]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Message deleted
 *       404:
 *         description: Message not found
 */
router.delete("/admin/delete/:id", deleteContact);

export default router;
