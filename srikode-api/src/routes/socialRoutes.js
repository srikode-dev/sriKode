import express from "express";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { validId } from "../middlewares/validId.js";
import {
  listSocialAccounts,
  connectSocialAccount,
  testSocialAccount,
  toggleSocialAccount,
  disconnectSocialAccount,
  listSocialPosts,
  retrySocialPost,
  deleteSocialPost,
  shareBlog,
  previewSocialCaptions,
  processSocialQueue
} from "../controllers/socialController.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);
router.use(isAuthenticated, authorizeRoles("admin"));

/**
 * @swagger
 * tags:
 *   name: Social
 *   description: Auto-posting new blogs to LinkedIn, Facebook Page, Telegram and Bluesky (admin only)
 */

/**
 * @swagger
 * /social/accounts:
 *   get:
 *     summary: List platforms and their connection status (tokens are never returned)
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: "{ accounts: [...] }" } }
 */
router.get("/accounts", listSocialAccounts);

/**
 * @swagger
 * /social/accounts/{platform}:
 *   put:
 *     summary: Connect a platform (credentials are checked with the platform, then stored encrypted)
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: platform, required: true, schema: { type: string, enum: [linkedin, facebook, telegram, bluesky] } }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { credentials: { type: object } } }
 *     responses: { 200: { description: Connected }, 400: { description: Platform rejected the credentials } }
 *   patch:
 *     summary: Switch auto-posting to a connected platform on or off
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: platform, required: true, schema: { type: string } }]
 *     responses: { 200: { description: Updated } }
 *   delete:
 *     summary: Disconnect a platform and delete its stored token
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: platform, required: true, schema: { type: string } }]
 *     responses: { 200: { description: Disconnected } }
 */
router.put("/accounts/:platform", connectSocialAccount);
router.patch("/accounts/:platform", toggleSocialAccount);
router.delete("/accounts/:platform", disconnectSocialAccount);

/**
 * @swagger
 * /social/accounts/{platform}/test:
 *   post:
 *     summary: Check that the stored token still works
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: platform, required: true, schema: { type: string } }]
 *     responses: { 200: { description: Works }, 400: { description: Token rejected } }
 */
router.post("/accounts/:platform/test", testSocialAccount);

/**
 * @swagger
 * /social/posts:
 *   get:
 *     summary: Share log (newest first)
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: "{ posts, counts }" } }
 */
router.get("/posts", listSocialPosts);

/**
 * @swagger
 * /social/posts/{id}/retry:
 *   post:
 *     summary: Retry a failed share now
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses: { 200: { description: "{ post }" } }
 * /social/posts/{id}:
 *   delete:
 *     summary: Remove a share from the log (does not delete it from the platform)
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: id, required: true, schema: { type: string } }]
 *     responses: { 200: { description: Removed } }
 */
router.post("/posts/:id/retry", retrySocialPost);
router.delete("/posts/:id", deleteSocialPost);

/**
 * @swagger
 * /social/share/{blogId}:
 *   post:
 *     summary: Share a live blog now (skips platforms it was already posted to)
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     parameters: [{ in: path, name: blogId, required: true, schema: { type: string } }]
 *     responses: { 200: { description: "{ shares, skipped }" } }
 */
router.post("/share/:blogId", shareBlog);

/**
 * @swagger
 * /social/preview:
 *   post:
 *     summary: Preview the caption each platform would get
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: "{ captions: { linkedin, facebook, telegram, bluesky } }" } }
 * /social/process:
 *   post:
 *     summary: Post any queued shares now
 *     tags: [Social]
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: "{ summary }" } }
 */
router.post("/preview", previewSocialCaptions);
router.post("/process", processSocialQueue);

export default router;
