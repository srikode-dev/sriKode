import Subscriber from "../models/Subscriber.js";
import { sendNewsletterConfirmEmail } from "../services/resendService.js";
import logger from "../config/logger.js";

// One confirmation email per address every 10 minutes, so the form can't flood someone's inbox
const CONFIRM_GAP_MS = 10 * 60 * 1000;
const PENDING_DAYS = 7;

const sendConfirmation = async (sub, kind) => {
  if (sub.confirmSentAt && Date.now() - new Date(sub.confirmSentAt).getTime() < CONFIRM_GAP_MS) return false;
  sub.confirmSentAt = new Date();
  await sub.save();
  await sendNewsletterConfirmEmail(sub.email, kind);
  return true;
};

/**
 * Public: Subscribe to newsletter (double opt-in).
 * Nobody starts getting emails, and nobody who opted out is signed back up, until the owner of the
 * address clicks the link we email them.
 */
export const subscribe = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!email) {
      return res.status(400).json({ success: false, message: "Email address is required" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: "Please enter a valid email address" });
    }

    const confirmMessage = "Almost done! We've sent you an email. Click the link in it to confirm your subscription.";
    let sub = await Subscriber.findOne({ email });

    if (!sub) {
      sub = await Subscriber.create({
        email,
        isActive: false,
        pendingConfirm: true,
        confirmExpiresAt: new Date(Date.now() + PENDING_DAYS * 24 * 3600 * 1000)
      });
      await sendConfirmation(sub, "subscribe");
      logger.info("New newsletter sign-up awaiting confirmation");
      return res.status(201).json({ success: true, pending: true, message: confirmMessage });
    }

    if (sub.isActive && sub.postEmails !== false) {
      return res.status(200).json({ success: true, message: "You are already subscribed to our newsletter!" });
    }

    if (sub.isActive) {
      // Subscribed, but turned post emails off: only the owner of the address can turn them back on
      await sendConfirmation(sub, "resume");
      return res.status(200).json({
        success: true,
        pending: true,
        message: "You're already subscribed. We've emailed you a link to turn new-post emails back on."
      });
    }

    // Unsubscribed earlier, or never confirmed: confirm again by email
    sub.pendingConfirm = true;
    await sendConfirmation(sub, "subscribe");
    return res.status(200).json({ success: true, pending: true, message: confirmMessage });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(200).json({ success: true, pending: true, message: "Almost done! Check your inbox to confirm." });
    }
    logger.error(`subscribe error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: Get all subscribers
 */
export const getAllSubscribersAdmin = async (req, res) => {
  try {
    const subscribers = await Subscriber.find({}).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: subscribers.length,
      subscribers
    });
  } catch (error) {
    logger.error(`getAllSubscribersAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: Delete a subscriber document
 */
export const deleteSubscriberAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const subscriber = await Subscriber.findById(id);

    if (!subscriber) {
      return res.status(404).json({ success: false, message: "Subscriber not found" });
    }

    await Subscriber.findByIdAndDelete(id);
    logger.info(`Subscriber ID: ${id} deleted by admin`);

    return res.status(200).json({
      success: true,
      message: "Subscriber removed successfully"
    });
  } catch (error) {
    logger.error(`deleteSubscriberAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};
