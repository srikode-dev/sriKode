import jwt from "jsonwebtoken";
import bcrypt from "bcrypt";
import { ADMIN_EMAIL, JWT_SECRET } from "../config/envConfig.js";
import logger from "../config/logger.js";
import { sealSecret, openSecret } from "../utils/secretBox.js";
import {
  generateTotpSecret,
  verifyTotp,
  otpauthUrl,
  generateRecoveryCodes,
  hashRecoveryCode
} from "../utils/totp.js";
import { getAdminSecurity, SESSION_HOURS, forgetTokenVersionCache } from "../services/adminSecurity.js";
import { loadAdminProfile } from "./adminProfileController.js";

/**
 * Admin login.
 *  1. Email + password (checked against ADMIN_EMAIL / ADMIN_PASSWORD_HASH in the environment).
 *  2. If two-step login is on, a 6-digit code from the authenticator app (or a recovery code).
 * Emergency switch: setting ADMIN_DISABLE_2FA=true in the environment skips step 2
 * (for a lost phone with no recovery codes); remove it again right after logging in.
 */

const adminPayload = () => ({
  id: "admin-srikode",
  name: process.env.ADMIN_NAME || "Admin",
  email: ADMIN_EMAIL,
  role: "admin"
});

/** Adds the name and photo from the admin's own profile (if saved) to what the admin panel gets. */
const withProfile = async (user) => {
  try {
    const p = await loadAdminProfile();
    return { ...user, name: p.name || user.name, avatar: p.avatar || "" };
  } catch {
    return user;
  }
};

const twoFactorBypassed = () => process.env.ADMIN_DISABLE_2FA === "true";

const issueSession = async (security, res, how) => {
  security.lastLoginAt = new Date();
  await security.save();
  const user = adminPayload();
  const token = jwt.sign({ ...user, tv: security.tokenVersion }, JWT_SECRET, { expiresIn: `${SESSION_HOURS}h` });
  logger.info(`Admin logged in (${how})`);
  return res.status(200).json({ success: true, message: "Login successful", token: `Bearer ${token}`, user: await withProfile(user), sessionHours: SESSION_HOURS });
};

const checkPassword = async (password) => {
  const adminHash = process.env.ADMIN_PASSWORD_HASH;
  if (!adminHash) throw new Error("ADMIN_PASSWORD_HASH is not set");
  return bcrypt.compare(String(password || ""), adminHash);
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required" });
    }
    if (!ADMIN_EMAIL || String(email).toLowerCase() !== ADMIN_EMAIL.toLowerCase() || !(await checkPassword(password))) {
      logger.warn("Failed admin login attempt");
      return res.status(401).json({ success: false, message: "Invalid credentials" });
    }

    const security = await getAdminSecurity();
    if (security.totpEnabled && !twoFactorBypassed()) {
      // Short-lived ticket that only works for the code step
      const challenge = jwt.sign({ purpose: "2fa", tv: security.tokenVersion }, JWT_SECRET, { expiresIn: "5m" });
      return res.status(200).json({ success: true, twoFactorRequired: true, challenge });
    }
    if (security.totpEnabled) logger.warn("Admin login skipped two-step login because ADMIN_DISABLE_2FA=true");
    return issueSession(security, res, "password");
  } catch (error) {
    logger.error(`Login handler error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

/** POST /auth/login/2fa  { challenge, code }  (code = 6 digits, or a recovery code like ABCD-EFGH) */
export const loginTwoFactor = async (req, res) => {
  try {
    const { challenge, code } = req.body || {};
    let ticket;
    try {
      ticket = jwt.verify(String(challenge || ""), JWT_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: "The login took too long. Please enter your password again.", restart: true });
    }
    const security = await getAdminSecurity();
    if (ticket.purpose !== "2fa" || ticket.tv !== security.tokenVersion || !security.totpEnabled) {
      return res.status(401).json({ success: false, message: "Please enter your password again.", restart: true });
    }

    const given = String(code || "").trim();
    if (/^\d{6}$/.test(given.replace(/\s/g, ""))) {
      const step = verifyTotp(openSecret(security.totpSecret), given, { afterStep: security.lastTotpStep });
      if (step === null) {
        logger.warn("Failed admin two-step code");
        return res.status(401).json({ success: false, message: "That code isn't right. Check your phone's time and try the latest code." });
      }
      security.lastTotpStep = step;
      return issueSession(security, res, "password + authenticator code");
    }

    const hash = hashRecoveryCode(given);
    const idx = security.recoveryCodes.indexOf(hash);
    if (!given || idx === -1) {
      logger.warn("Failed admin recovery code");
      return res.status(401).json({ success: false, message: "That code isn't right." });
    }
    security.recoveryCodes.splice(idx, 1);
    logger.warn(`Admin used a recovery code (${security.recoveryCodes.length} left)`);
    return issueSession(security, res, "password + recovery code");
  } catch (error) {
    logger.error(`loginTwoFactor error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Internal Server Error" });
  }
};

export const getMe = async (req, res) => res.status(200).json({ success: true, user: await withProfile(req.user) });

// ─── Security settings (logged-in admin) ─────────────────────────────────────

const statusOf = (s) => ({
  totpEnabled: s.totpEnabled,
  enabledAt: s.enabledAt,
  recoveryCodesLeft: s.recoveryCodes.length,
  lastLoginAt: s.lastLoginAt,
  sessionHours: SESSION_HOURS,
  bypassActive: twoFactorBypassed()
});

export const getSecurityStatus = async (req, res) => {
  try {
    return res.status(200).json({ success: true, ...statusOf(await getAdminSecurity()) });
  } catch (error) {
    logger.error(`getSecurityStatus error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load security settings." });
  }
};

/** Step 1 of turning on two-step login: a new secret to scan (not active until confirmed with a code). */
export const startTwoFactorSetup = async (req, res) => {
  try {
    const security = await getAdminSecurity();
    if (security.totpEnabled) return res.status(400).json({ success: false, message: "Two-step login is already on." });
    const secret = generateTotpSecret();
    security.pendingSecret = sealSecret(secret);
    await security.save();
    return res.status(200).json({ success: true, secret, otpauthUrl: otpauthUrl({ secret, account: ADMIN_EMAIL || "admin" }) });
  } catch (error) {
    logger.error(`startTwoFactorSetup error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't start the setup." });
  }
};

/** Step 2: confirm with a code from the app. Returns recovery codes once. */
export const confirmTwoFactorSetup = async (req, res) => {
  try {
    const security = await getAdminSecurity();
    if (!security.pendingSecret) return res.status(400).json({ success: false, message: "Start the setup first." });
    const secret = openSecret(security.pendingSecret);
    const step = verifyTotp(secret, req.body?.code);
    if (step === null) return res.status(400).json({ success: false, message: "That code isn't right. Try the latest code from the app." });
    const codes = generateRecoveryCodes();
    security.totpSecret = security.pendingSecret;
    security.pendingSecret = "";
    security.totpEnabled = true;
    security.lastTotpStep = step;
    security.enabledAt = new Date();
    security.recoveryCodes = codes.map(hashRecoveryCode);
    await security.save();
    logger.info("Admin turned on two-step login");
    return res.status(200).json({ success: true, recoveryCodes: codes, ...statusOf(security) });
  } catch (error) {
    logger.error(`confirmTwoFactorSetup error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't turn on two-step login." });
  }
};

/** Turning it off needs the password and a current code (or a recovery code). */
export const disableTwoFactor = async (req, res) => {
  try {
    const { password, code } = req.body || {};
    if (!(await checkPassword(password))) return res.status(401).json({ success: false, message: "Wrong password." });
    const security = await getAdminSecurity();
    if (!security.totpEnabled) return res.status(400).json({ success: false, message: "Two-step login is already off." });
    const okCode =
      verifyTotp(openSecret(security.totpSecret), code, { afterStep: security.lastTotpStep }) !== null ||
      security.recoveryCodes.includes(hashRecoveryCode(code));
    if (!okCode) return res.status(400).json({ success: false, message: "That code isn't right." });
    Object.assign(security, { totpEnabled: false, totpSecret: "", pendingSecret: "", recoveryCodes: [], enabledAt: null, lastTotpStep: -1 });
    await security.save();
    logger.warn("Admin turned off two-step login");
    return res.status(200).json({ success: true, ...statusOf(security) });
  } catch (error) {
    logger.error(`disableTwoFactor error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't turn off two-step login." });
  }
};

export const regenerateRecoveryCodes = async (req, res) => {
  try {
    const security = await getAdminSecurity();
    if (!security.totpEnabled) return res.status(400).json({ success: false, message: "Turn on two-step login first." });
    if (verifyTotp(openSecret(security.totpSecret), req.body?.code, { afterStep: security.lastTotpStep }) === null) {
      return res.status(400).json({ success: false, message: "Enter the current code from your app." });
    }
    const codes = generateRecoveryCodes();
    security.recoveryCodes = codes.map(hashRecoveryCode);
    await security.save();
    return res.status(200).json({ success: true, recoveryCodes: codes, ...statusOf(security) });
  } catch (error) {
    logger.error(`regenerateRecoveryCodes error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't create new recovery codes." });
  }
};

/** Signs out every device (including this one) by raising the token version. */
export const logoutEverywhere = async (req, res) => {
  try {
    const security = await getAdminSecurity();
    security.tokenVersion += 1;
    await security.save();
    forgetTokenVersionCache();
    logger.warn("Admin signed out all sessions");
    return res.status(200).json({ success: true, message: "Signed out everywhere." });
  } catch (error) {
    logger.error(`logoutEverywhere error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't sign out other sessions." });
  }
};
