import logger from "../config/logger.js";

/**
 * Bot protection for public forms (comments, contact, newsletter): a honeypot.
 * The forms have a hidden "website" field that people never see. Bots that fill every field
 * fill it too; they get a normal-looking "success" reply and nothing is saved.
 * (Per-IP rate limits on each form do the rest.)
 */
export const humanCheck = (successMessage = "Thanks!") => (req, res, next) => {
  const body = req.body || {};
  const trap = body.website;
  delete body.website;
  if (trap && String(trap).trim()) {
    logger.warn(`Honeypot caught a bot on ${req.originalUrl}`);
    return res.status(200).json({ success: true, message: successMessage });
  }
  return next();
};
