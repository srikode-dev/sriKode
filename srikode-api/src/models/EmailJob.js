import mongoose from "mongoose";

/**
 * One outgoing mailing in the email outbox: a new-post email, a daily digest, a weekly/monthly
 * roundup or an announcement.
 * Recipients are fixed when sending starts; each one is sent once, in batches of up to 100,
 * as far as the day's Resend quota allows. Whatever is left goes out on the next run.
 */
const recipientSchema = new mongoose.Schema(
  {
    email: { type: String, required: true },
    status: { type: String, enum: ["pending", "sent", "skipped", "failed"], default: "pending" },
    sentAt: { type: Date, default: null }
  },
  { _id: false }
);

const emailJobSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["post", "digest", "roundup", "announcement"], required: true },
    // "post:<blogId>" / "digest:<YYYY-MM-DD>": stops the same mailing being queued twice
    dedupeKey: { type: String, default: undefined },
    status: {
      type: String,
      enum: ["queued", "sending", "done", "failed", "cancelled"],
      default: "queued",
      index: true
    },
    subject: { type: String, default: "" },
    // Announcement content (post and digest emails are built from their blogs at send time)
    message: { type: String, default: "" },
    buttonText: { type: String, default: "" },
    buttonUrl: { type: String, default: "" },
    blogs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Blog" }],
    // Weekly/monthly roundup: the period and its posts. Kept apart from `blogs`, which marks a
    // post as already emailed (a roundup must not stop a post's own email).
    period: { type: String, enum: ["week", "month"], default: undefined },
    calendarMonth: { type: Boolean, default: false },
    rangeFrom: { type: Date, default: null },
    rangeTo: { type: Date, default: null },
    roundupBlogs: [{ type: mongoose.Schema.Types.ObjectId, ref: "Blog" }],
    intro: { type: String, default: "" },
    // Rendered once when sending starts; {{PREFS_URL}} is filled in per recipient
    html: { type: String, default: "" },
    sendAfter: { type: Date, default: Date.now, index: true },
    recipients: { type: [recipientSchema], default: undefined },
    total: { type: Number, default: 0 },
    sent: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    failed: { type: Number, default: 0 },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: "" },
    startedAt: { type: Date, default: null },
    finishedAt: { type: Date, default: null },
    createdBy: { type: String, default: "" }
  },
  { timestamps: true }
);

emailJobSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
emailJobSchema.index({ blogs: 1 });

const EmailJob = mongoose.model("EmailJob", emailJobSchema);
export default EmailJob;
