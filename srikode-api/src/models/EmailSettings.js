import mongoose from "mongoose";

/** Singleton (key "default"): how new-post emails go out, and the Resend plan limits. */
const emailSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    // instant = one email per post as it goes live; digest = one email a day listing new posts; off = none
    postMode: { type: String, enum: ["instant", "digest", "off"], default: "instant" },
    // Automatic roundups, sent with the daily cron run: weekly on Mondays, monthly on the 1st
    roundupWeekly: { type: Boolean, default: false },
    roundupMonthly: { type: Boolean, default: false },
    dailyLimit: { type: Number, default: 100, min: 1 },
    monthlyLimit: { type: Number, default: 3000, min: 1 },
    // Emails kept free each day for welcome, contact-form and comment emails
    reserve: { type: Number, default: 10, min: 0 },
    // Resend said the quota is used up: nothing is sent before this time
    pausedUntil: { type: Date, default: null },
    // Only one outbox run at a time, across all server instances
    lockedUntil: { type: Date, default: null }
  },
  { timestamps: true }
);

const EmailSettings = mongoose.model("EmailSettings", emailSettingsSchema);
export default EmailSettings;
