import mongoose from "mongoose";

// One share of one blog to one platform. The unique index stops a blog being posted twice to the same place.
const socialPostSchema = new mongoose.Schema(
  {
    blog: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", default: null },
    title: { type: String, default: "" },
    slug: { type: String, default: "" },
    platform: { type: String, enum: ["linkedin", "facebook", "telegram", "bluesky"], required: true },
    status: { type: String, enum: ["pending", "posting", "posted", "failed"], default: "pending" },
    trigger: { type: String, enum: ["schedule", "publish", "manual"], default: "publish" },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: () => new Date() },
    lockedUntil: { type: Date, default: null },
    postUrl: { type: String, default: "" },
    postId: { type: String, default: "" },
    error: { type: String, default: "" },
    postedAt: { type: Date, default: null }
  },
  { timestamps: true }
);

socialPostSchema.index({ blog: 1, platform: 1 }, { unique: true, partialFilterExpression: { blog: { $type: "objectId" } } });
socialPostSchema.index({ status: 1, nextAttemptAt: 1 });
socialPostSchema.index({ createdAt: -1 });

export default mongoose.models.SocialPost || mongoose.model("SocialPost", socialPostSchema);
