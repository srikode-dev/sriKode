import mongoose from "mongoose";

/** Emails sent through Resend per UTC day: every email counts towards the plan's quota. */
const emailUsageSchema = new mongoose.Schema({
  day: { type: String, required: true, unique: true }, // "YYYY-MM-DD" (UTC)
  count: { type: Number, default: 0 }
});

const EmailUsage = mongoose.model("EmailUsage", emailUsageSchema);
export default EmailUsage;
