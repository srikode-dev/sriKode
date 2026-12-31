import mongoose from "mongoose";

/**
 * Used with router.param("id", validId): a route's :id must look like a real record id.
 * A malformed id gets a clear 400 instead of a database error (500).
 */
export const validId = (req, res, next, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, message: "That id isn't valid." });
  }
  return next();
};
