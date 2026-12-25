import express from "express";
import {
  login,
  loginTwoFactor,
  getMe,
  getSecurityStatus,
  startTwoFactorSetup,
  confirmTwoFactorSetup,
  disableTwoFactor,
  regenerateRecoveryCodes,
  logoutEverywhere
} from "../controllers/authController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { loginLimiter } from "../middlewares/rateLimiter.js";
import { getAdminProfile, updateAdminProfile } from "../controllers/adminProfileController.js";

const router = express.Router();

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Admin login
 *     description: Validates admin credentials against environment configuration and returns a signed JWT Bearer token (valid for 7 days).
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@srikode.dev
 *               password:
 *                 type: string
 *                 format: password
 *                 example: your-admin-password
 *     responses:
 *       200:
 *         description: Login successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Login successful" }
 *                 token: { type: string, example: "Bearer eyJhbGciOiJIUzI1NiIs..." }
 *                 user:
 *                   type: object
 *                   properties:
 *                     id: { type: string }
 *                     name: { type: string }
 *                     email: { type: string }
 *                     role: { type: string, example: "admin" }
 *       400:
 *         description: Missing email or password
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ErrorResponse" }
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema: { $ref: "#/components/schemas/ErrorResponse" }
 */
router.post("/login", loginLimiter, login);

/**
 * @swagger
 * /auth/login/2fa:
 *   post:
 *     summary: Second login step, the 6-digit authenticator code (or a recovery code)
 *     tags: [Auth]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [challenge, code]
 *             properties:
 *               challenge: { type: string, description: From the login response when twoFactorRequired is true }
 *               code: { type: string, example: "123456" }
 *     responses:
 *       200: { description: Logged in (token) }
 *       401: { description: Wrong code or expired login }
 */
router.post("/login/2fa", loginLimiter, loginTwoFactor);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     summary: Get current authenticated user
 *     description: Validates the JWT Bearer token and returns the decoded admin payload.
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Authenticated user details
 *       401:
 *         description: Missing, invalid, or expired token
 */
router.get("/me", isAuthenticated, getMe);

/**
 * @swagger
 * /auth/security:
 *   get:
 *     summary: Two-step login status, recovery codes left, session length
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Status }
 * /auth/2fa/setup:
 *   post:
 *     summary: Start turning on two-step login (returns a secret / otpauth URL to scan)
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Secret to add to the authenticator app }
 * /auth/2fa/confirm:
 *   post:
 *     summary: Finish setup with a code from the app; returns one-time recovery codes
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { code: { type: string } } }
 *     responses:
 *       200: { description: Enabled }
 * /auth/2fa/disable:
 *   post:
 *     summary: Turn off two-step login (password + current code)
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema: { type: object, properties: { password: { type: string }, code: { type: string } } }
 *     responses:
 *       200: { description: Disabled }
 * /auth/2fa/recovery-codes:
 *   post:
 *     summary: Replace the recovery codes (needs a current code)
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: New codes }
 * /auth/logout-all:
 *   post:
 *     summary: Sign out every device, including this one
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Done }
 */
const adminOnly = [isAuthenticated, authorizeRoles("admin")];
router.get("/security", adminOnly, getSecurityStatus);
router.post("/2fa/setup", adminOnly, startTwoFactorSetup);
router.post("/2fa/confirm", adminOnly, confirmTwoFactorSetup);
router.post("/2fa/disable", adminOnly, loginLimiter, disableTwoFactor);
router.post("/2fa/recovery-codes", adminOnly, regenerateRecoveryCodes);
router.post("/logout-all", adminOnly, logoutEverywhere);

/**
 * @swagger
 * /auth/profile:
 *   get:
 *     summary: The admin's own profile (admin panel only; separate from the About page and author box)
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       200: { description: Profile }
 *   put:
 *     summary: Save the admin's name, title, bio, phone, location and photo
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name: { type: string }
 *               title: { type: string }
 *               bio: { type: string }
 *               phone: { type: string }
 *               location: { type: string }
 *               avatar: { type: string, description: "Link returned by /blogs/admin/upload-image" }
 *     responses:
 *       200: { description: Saved }
 */
router.get("/profile", adminOnly, getAdminProfile);
router.put("/profile", adminOnly, updateAdminProfile);

export default router;
