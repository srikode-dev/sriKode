import resend from "../config/resend.js";
import { RESEND_FROM_EMAIL, ADMIN_EMAIL, APP_NAME } from "../config/envConfig.js";
import { recordEmailUsage } from "./emailUsage.js";
import { preferencesUrl } from "../utils/newsletterToken.js";
import logger from "../config/logger.js";
import ejs from "ejs";
import path from "path";
import { fileURLToPath } from "url";

// Get directory name in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Construct the sender address using APP_NAME to prevent 'no-reply' from showing as the name
const defaultAppName = APP_NAME || "SriKode";
export const senderAddress = RESEND_FROM_EMAIL ? `${defaultAppName} <${RESEND_FROM_EMAIL}>` : `${defaultAppName} <onboarding@resend.dev>`;

// Helper to render EJS templates
export const renderTemplate = async (templateName, data) => {
  const templatePath = path.join(__dirname, `../templates/emails/${templateName}.ejs`);
  return await ejs.renderFile(templatePath, data);
};

// Helper to unescape HTML entities saved in the DB by xss-sanitizer
export const unescapeHtml = (str) => {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/g, '/');
};

/**
 * Sends a notification email to the admin when a new contact query is submitted.
 */
export const sendContactEmail = async (name, email, subject, message) => {
  try {
    if (!process.env.RESEND_API_KEY) {
      logger.warn("Resend email API key is not set. Skipping contact form email dispatch.");
      return null;
    }

    const htmlContent = await renderTemplate("contactEmail", { name, email, subject, message });

    const { data, error } = await resend.emails.send({
      from: senderAddress,
      to: ADMIN_EMAIL || "srikode.hq@gmail.com",
      subject: `📩 SriKode Contact Query: ${subject}`,
      html: htmlContent
    });

    if (error) {
      logger.error(`Resend API response error: ${JSON.stringify(error)}`);
      return null;
    }

    await recordEmailUsage(1);

    logger.info(`Notification email sent to admin successfully. Email ID: ${data?.id}`);
    return data;
  } catch (error) {
    logger.error(`Resend sendContactEmail error: ${error.message}`);
    return null;
  }
};

/**
 * Sends a thank-you email to the guest commenter letting them know their comment is pending approval.
 */
export const sendCommentThankYouEmail = async (email, name, blogTitle) => {
  try {
    if (!process.env.RESEND_API_KEY) {
      logger.warn("Resend email API key is not set. Skipping guest comment thank-you email dispatch.");
      return null;
    }

    const htmlContent = await renderTemplate("commentThankYouEmail", { name, blogTitle });

    const { data, error } = await resend.emails.send({
      from: senderAddress,
      to: email,
      subject: `💬 Thank you for commenting on SriKode!`,
      html: htmlContent
    });

    if (error) {
      logger.error(`Resend sendCommentThankYouEmail error details: ${JSON.stringify(error)}`);
      return null;
    }

    await recordEmailUsage(1);

    logger.info(`Guest comment thank-you email sent to ${email}. ID: ${data?.id}`);
    return data;
  } catch (error) {
    logger.error(`Resend sendCommentThankYouEmail error: ${error.message}`);
    return null;
  }
};

/**
 * Sends a welcome email when a user subscribes to the newsletter.
 */
export const sendNewsletterWelcomeEmail = async (email) => {
  try {
    if (!process.env.RESEND_API_KEY) {
      logger.warn("Resend email API key is not set. Skipping newsletter welcome email dispatch.");
      return null;
    }

    const htmlContent = await renderTemplate("newsletterWelcomeEmail", { prefsUrl: preferencesUrl(email) });

    const { data, error } = await resend.emails.send({
      from: senderAddress,
      to: email,
      subject: `🚀 Welcome to the SriKode Newsletter!`,
      html: htmlContent
    });

    if (error) {
      logger.error(`Resend sendNewsletterWelcomeEmail error details: ${JSON.stringify(error)}`);
      return null;
    }

    await recordEmailUsage(1);

    logger.info(`Newsletter welcome email sent to: ${email}. ID: ${data?.id}`);
    return data;
  } catch (error) {
    logger.error(`Resend sendNewsletterWelcomeEmail error: ${error.message}`);
    return null;
  }
};

/**
 * Double opt-in: asks a new sign-up to confirm (kind "subscribe"), or someone who turned post
 * emails off to turn them back on themselves (kind "resume"). The link opens the preferences page.
 */
export const sendNewsletterConfirmEmail = async (email, kind = "subscribe") => {
  try {
    if (!process.env.RESEND_API_KEY) {
      logger.warn("Resend email API key is not set. Skipping newsletter confirmation email.");
      return null;
    }
    const htmlContent = await renderTemplate("confirmSubscriptionEmail", { kind, prefsUrl: preferencesUrl(email) });
    const { data, error } = await resend.emails.send({
      from: senderAddress,
      to: email,
      subject: kind === "resume" ? "Turn SriKode new-post emails back on?" : "Please confirm your SriKode subscription",
      html: htmlContent
    });
    if (error) {
      logger.error(`Resend sendNewsletterConfirmEmail error details: ${JSON.stringify(error)}`);
      return null;
    }
    await recordEmailUsage(1);
    return data;
  } catch (error) {
    logger.error(`Resend sendNewsletterConfirmEmail error: ${error.message}`);
    return null;
  }
};

// New-post emails, digests and announcements go through the email outbox (services/emailOutbox.js)
