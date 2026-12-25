import AdminProfile from "../models/AdminProfile.js";
import { ADMIN_EMAIL } from "../config/envConfig.js";
import logger from "../config/logger.js";

const LIMITS = { name: 80, title: 120, bio: 500, phone: 30, location: 80, avatar: 500 };
const FIELDS = Object.keys(LIMITS);

/** The admin's profile, or an empty one if it was never saved. */
export const loadAdminProfile = async () => {
  const doc = await AdminProfile.findOne({ key: "default" }).lean();
  const out = { email: ADMIN_EMAIL || "" };
  for (const f of FIELDS) out[f] = doc?.[f] || "";
  out.updatedAt = doc?.updatedAt || null;
  return out;
};

/** GET /auth/profile */
export const getAdminProfile = async (req, res) => {
  try {
    return res.status(200).json({ success: true, profile: await loadAdminProfile() });
  } catch (error) {
    logger.error(`getAdminProfile error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load your profile." });
  }
};

/** PUT /auth/profile  { name, title, bio, phone, location, avatar } */
export const updateAdminProfile = async (req, res) => {
  try {
    const body = req.body || {};
    const update = {};
    for (const f of FIELDS) {
      if (body[f] === undefined) continue;
      if (typeof body[f] !== "string") return res.status(400).json({ success: false, message: `Invalid ${f}.` });
      const v = body[f].trim();
      if (v.length > LIMITS[f]) return res.status(400).json({ success: false, message: `The ${f} is too long (max ${LIMITS[f]} characters).` });
      update[f] = v;
    }
    // Photos come from the upload route, which returns an https link
    if (update.avatar && !/^https:\/\/[^\s<>"]+$/.test(update.avatar)) {
      return res.status(400).json({ success: false, message: "The photo must be an uploaded image." });
    }
    if (update.phone && !/^[+()\d\s-]*$/.test(update.phone)) {
      return res.status(400).json({ success: false, message: "The phone number can only have digits, spaces, +, - and brackets." });
    }

    await AdminProfile.findOneAndUpdate({ key: "default" }, { $set: update }, { upsert: true, runValidators: true });
    return res.status(200).json({ success: true, message: "Profile saved.", profile: await loadAdminProfile() });
  } catch (error) {
    logger.error(`updateAdminProfile error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't save your profile." });
  }
};
