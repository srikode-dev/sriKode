import mongoose from "mongoose";

const subscriberSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    index: true,
    trim: true,
    lowercase: true
  },
  // false = fully unsubscribed: gets nothing at all
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  // false = still subscribed, but no new-post / digest emails (announcements still arrive)
  postEmails: {
    type: Boolean,
    default: true
  },
  postEmailsPausedAt: { type: Date, default: null },
  // Double opt-in: a new sign-up gets nothing until it clicks the confirmation link
  pendingConfirm: { type: Boolean, default: false },
  confirmSentAt: { type: Date, default: null },
  confirmedAt: { type: Date, default: null },
  // Set only on brand-new unconfirmed sign-ups: MongoDB deletes them when this passes
  confirmExpiresAt: { type: Date, default: undefined },
  unsubscribedAt: { type: Date, default: null },
  subscribedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

subscriberSchema.index({ confirmExpiresAt: 1 }, { expireAfterSeconds: 0 });

const Subscriber = mongoose.model("Subscriber", subscriberSchema);
export default Subscriber;
