import mongoose from "mongoose";

/**
 * Admin account security (singleton, key "default"). The admin's email and password stay in the
 * environment variables; this holds the two-step login settings and the session version.
 */
const adminSecuritySchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    totpEnabled: { type: Boolean, default: false },
    totpSecret: { type: String, default: "" }, // encrypted (secretBox)
    pendingSecret: { type: String, default: "" }, // encrypted, while setting up
    lastTotpStep: { type: Number, default: -1 }, // stops a code being used twice
    recoveryCodes: { type: [String], default: [] }, // sha256 hashes, each usable once
    // Raised by "Log out everywhere": every token signed with an older version stops working
    tokenVersion: { type: Number, default: 1 },
    lastLoginAt: { type: Date, default: null },
    enabledAt: { type: Date, default: null }
  },
  { timestamps: true }
);

const AdminSecurity = mongoose.model("AdminSecurity", adminSecuritySchema);
export default AdminSecurity;
