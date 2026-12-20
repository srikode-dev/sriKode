import mongoose from "mongoose";

/**
 * One real reader viewing one page on one day (repeat views the same day aren't counted again).
 * Sent by the reader's browser after the page has been open a few seconds, so crawlers that
 * don't run JavaScript never show up here. No IP address is stored.
 */
const visitSchema = new mongoose.Schema(
  {
    day: { type: String, required: true }, // IST "YYYY-MM-DD"
    vh: { type: String, required: true }, // anonymous visitor id (changes daily)
    path: { type: String, required: true },
    blog: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", default: null },
    country: { type: String, default: "Unknown" },
    city: { type: String, default: "Unknown" },
    refType: { type: String, default: "direct" },
    refHost: { type: String, default: "" },
    landing: { type: Boolean, default: false }, // first page of the visit
    device: String,
    browser: String,
    os: String,
    seconds: { type: Number, default: 0 },
    scroll: { type: Number, default: 0 }, // deepest scroll, %
    engaged: { type: Boolean, default: false }, // read at least half, or stayed 30s+
    at: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

visitSchema.index({ vh: 1, day: 1, path: 1 }, { unique: true });
visitSchema.index({ day: 1 });
// Raw visits are kept for about 13 months
visitSchema.index({ at: 1 }, { expireAfterSeconds: 400 * 24 * 3600 });

export default mongoose.model("Visit", visitSchema);
