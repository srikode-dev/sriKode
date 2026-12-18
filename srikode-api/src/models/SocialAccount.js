import mongoose from "mongoose";

// One document per platform. Tokens live encrypted in `secret` and are never sent to the browser.
const socialAccountSchema = new mongoose.Schema(
  {
    platform: { type: String, enum: ["linkedin", "facebook", "telegram", "bluesky"], required: true, unique: true },
    enabled: { type: Boolean, default: false },
    secret: { type: String, default: "" },
    // Non-secret details shown in the admin (e.g. channel name, page id, handle)
    publicInfo: { type: mongoose.Schema.Types.Mixed, default: {} },
    accountName: { type: String, default: "" },
    connectedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
    lastTestedAt: { type: Date, default: null },
    lastError: { type: String, default: "" }
  },
  { timestamps: true }
);

export default mongoose.models.SocialAccount || mongoose.model("SocialAccount", socialAccountSchema);
