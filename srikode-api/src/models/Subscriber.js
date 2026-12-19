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
  unsubscribedAt: { type: Date, default: null },
  subscribedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

const Subscriber = mongoose.model("Subscriber", subscriberSchema);
export default Subscriber;
