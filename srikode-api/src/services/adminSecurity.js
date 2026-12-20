import AdminSecurity from "../models/AdminSecurity.js";

/** Session length for admin logins. */
export const SESSION_HOURS = 24;

export const getAdminSecurity = () =>
  AdminSecurity.findOneAndUpdate(
    { key: "default" },
    { $setOnInsert: { key: "default" } },
    { upsert: true, returnDocument: "after" }
  );

// The token version is checked on every admin request: cache it briefly per server instance
let cached = { version: null, at: 0 };
const CACHE_MS = 15 * 1000;

export const currentTokenVersion = async () => {
  if (cached.version !== null && Date.now() - cached.at < CACHE_MS) return cached.version;
  const doc = await AdminSecurity.findOne({ key: "default" }).select("tokenVersion").lean();
  cached = { version: doc?.tokenVersion ?? 1, at: Date.now() };
  return cached.version;
};

export const forgetTokenVersionCache = () => {
  cached = { version: null, at: 0 };
};
