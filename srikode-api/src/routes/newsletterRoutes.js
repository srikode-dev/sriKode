import express from "express";
import {
  subscribe,
  getAllSubscribersAdmin,
  deleteSubscriberAdmin
} from "../controllers/newsletterController.js";
import {
  showPreferences,
  updatePreferences,
  oneClickUnsubscribe,
  legacyUnsubscribe,
  getOverview,
  updateEmailSettings,
  listEmailJobs,
  sendAnnouncement,
  roundupPreview,
  sendRoundup,
  runOutbox,
  retryEmailJob,
  cancelEmailJob,
  updateSubscriberAdmin
} from "../controllers/emailController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { newsletterLimiter } from "../middlewares/rateLimiter.js";
import { humanCheck } from "../middlewares/humanCheck.js";
import { validId } from "../middlewares/validId.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);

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
router.post("/subscribe", newsletterLimiter, humanCheck("Almost done! We've sent you an email. Click the link in it to confirm your subscription."), subscribe);

/**
 * @swagger
 * /newsletter/unsubscribe:
 *   get:
 *     summary: Old unsubscribe link (needs the signed token; redirects to the preferences page)
 *     tags: [Newsletter]
 *     parameters:
 *       - { in: query, name: e, required: true, schema: { type: string, format: email } }
 *       - { in: query, name: t, required: true, schema: { type: string } }
 *     responses:
 *       302: { description: Redirect to /newsletter/preferences }
 *       400: { description: Missing or invalid token }
 */
router.get("/unsubscribe", legacyUnsubscribe);

/**
 * @swagger
 * /newsletter/preferences:
 *   get:
 *     summary: Subscriber email-preferences page (HTML). Opening it changes nothing.
 *     tags: [Newsletter]
 *     parameters:
 *       - { in: query, name: e, required: true, schema: { type: string, format: email } }
 *       - { in: query, name: t, required: true, schema: { type: string }, description: Signed token from the email link }
 *     responses:
 *       200: { description: HTML page }
 *       400: { description: Invalid link }
 *   post:
 *     summary: Apply a choice from the preferences page (HTML form)
 *     tags: [Newsletter]
 *     requestBody:
 *       content:
 *         application/x-www-form-urlencoded:
 *           schema:
 *             type: object
 *             properties:
 *               e: { type: string }
 *               t: { type: string }
 *               action: { type: string, enum: [pause, resume, unsubscribe, resubscribe] }
 *     responses:
 *       200: { description: HTML page with the result }
 */
router.get("/preferences", showPreferences);
router.post("/preferences", updatePreferences);

/**
 * @swagger
 * /newsletter/one-click:
 *   post:
 *     summary: RFC 8058 one-click unsubscribe (List-Unsubscribe-Post). scope=posts stops post emails; scope=all unsubscribes.
 *     tags: [Newsletter]
 *     parameters:
 *       - { in: query, name: e, required: true, schema: { type: string } }
 *       - { in: query, name: t, required: true, schema: { type: string } }
 *       - { in: query, name: scope, schema: { type: string, enum: [posts, all] } }
 *     responses:
 *       200: { description: Done }
 */
router.post("/one-click", oneClickUnsubscribe);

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

/**
 * @swagger
 * /newsletter/admin/subscribers/{id}:
 *   patch:
 *     summary: Turn a subscriber's post emails on/off, or (un)subscribe them
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { postEmails: { type: boolean }, isActive: { type: boolean } } }
 *     responses:
 *       200: { description: Updated subscriber }
 */
router.patch("/admin/subscribers/:id", updateSubscriberAdmin);

/**
 * @swagger
 * /newsletter/admin/email/overview:
 *   get:
 *     summary: Email outbox overview (settings, Resend usage, audience counts, queue)
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Overview }
 * /newsletter/admin/email/settings:
 *   put:
 *     summary: Save post-email mode (instant | digest | off) and plan limits
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               postMode: { type: string, enum: [instant, digest, off] }
 *               dailyLimit: { type: integer, example: 100 }
 *               monthlyLimit: { type: integer, example: 3000 }
 *               reserve: { type: integer, example: 10 }
 *               clearPause: { type: boolean }
 *     responses:
 *       200: { description: Updated overview }
 * /newsletter/admin/email/jobs:
 *   get:
 *     summary: Recent outbox mailings
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Jobs }
 * /newsletter/admin/email/announcement:
 *   post:
 *     summary: Send an announcement to every subscriber (including those with post emails off), or a test to yourself
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [subject, message]
 *             properties:
 *               subject: { type: string }
 *               message: { type: string, description: Plain text; blank lines make paragraphs }
 *               buttonText: { type: string }
 *               buttonUrl: { type: string }
 *               test: { type: boolean }
 *     responses:
 *       201: { description: Queued (and sent as far as today's quota allows) }
 * /newsletter/admin/email/process:
 *   post:
 *     summary: Run the outbox now
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Run result }
 * /newsletter/admin/email/jobs/{id}/retry:
 *   post:
 *     summary: Retry a failed or cancelled mailing
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Requeued }
 * /newsletter/admin/email/roundup/preview:
 *   get:
 *     summary: Preview the weekly or monthly digest
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: period, required: true, schema: { type: string, enum: [week, month] } }
 *       - { in: query, name: calendarMonth, schema: { type: string, enum: ["1"] } }
 *       - { in: query, name: intro, schema: { type: string } }
 *     responses:
 *       200: { description: "{ subject, html, count, rangeLabel, posts }" }
 * /newsletter/admin/email/roundup:
 *   post:
 *     summary: Send the weekly or monthly digest (or a test to the admin)
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       201: { description: Queued }
 * /newsletter/admin/email/jobs/{id}/cancel:
 *   post:
 *     summary: Cancel a mailing that is still waiting
 *     tags: [Newsletter]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200: { description: Cancelled }
 */
router.get("/admin/email/overview", getOverview);
router.put("/admin/email/settings", updateEmailSettings);
router.get("/admin/email/jobs", listEmailJobs);
router.post("/admin/email/announcement", sendAnnouncement);
router.get("/admin/email/roundup/preview", roundupPreview);
router.post("/admin/email/roundup", sendRoundup);
router.post("/admin/email/process", runOutbox);
router.post("/admin/email/jobs/:id/retry", retryEmailJob);
router.post("/admin/email/jobs/:id/cancel", cancelEmailJob);

export default router;
