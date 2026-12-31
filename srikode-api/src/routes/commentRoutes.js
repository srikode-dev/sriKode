import express from "express";
import {
  getCommentsByBlog,
  submitComment,
  getAllCommentsAdmin,
  toggleCommentApproval,
  deleteComment
} from "../controllers/commentController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { commentLimiter } from "../middlewares/rateLimiter.js";
import { humanCheck } from "../middlewares/humanCheck.js";
import { validId } from "../middlewares/validId.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);

// --- PUBLIC ROUTES ---

/**
 * @swagger
 * /comments/post/{slug}:
 *   get:
 *     summary: Get approved comments for a blog
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of approved comments (emails omitted)
 *       404:
 *         description: Blog not found
 */
router.get("/post/:slug", getCommentsByBlog);

/**
 * @swagger
 * /comments/post/{slug}:
 *   post:
 *     summary: Submit a guest comment
 *     description: Submits a comment for moderation (`isApproved` defaults to `false`).
 *     tags: [Comments]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, text]
 *             properties:
 *               name: { type: string, example: "Jane Doe" }
 *               email: { type: string, format: email, example: "jane@example.com" }
 *               text: { type: string, example: "Very helpful article!" }
 *     responses:
 *       201:
 *         description: Comment submitted for moderation
 *       400:
 *         description: Missing required fields
 *       404:
 *         description: Blog not found
 */
router.post("/post/:slug", commentLimiter, humanCheck("Thanks! Your comment is awaiting approval."), submitComment);

// --- ADMIN ROUTES ---
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * /comments/admin/all:
 *   get:
 *     summary: List all comments (admin)
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: approved
 *         schema: { type: boolean }
 *         description: Filter by approval status
 *     responses:
 *       200:
 *         description: List of comments with populated blog title & slug
 */
router.get("/admin/all", getAllCommentsAdmin);

/**
 * @swagger
 * /comments/admin/approve/{id}:
 *   put:
 *     summary: Approve or unapprove a comment
 *     tags: [Comments]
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
 *             required: [isApproved]
 *             properties:
 *               isApproved: { type: boolean, example: true }
 *     responses:
 *       200:
 *         description: Comment approval status updated
 *       404:
 *         description: Comment not found
 */
router.put("/admin/approve/:id", toggleCommentApproval);

/**
 * @swagger
 * /comments/admin/delete/{id}:
 *   delete:
 *     summary: Delete a comment
 *     tags: [Comments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Comment deleted
 *       404:
 *         description: Comment not found
 */
router.delete("/admin/delete/:id", deleteComment);

export default router;
