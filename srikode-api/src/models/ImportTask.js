import mongoose from "mongoose";

// One AI image a bulk-imported blog needs (its cover, or an in-article figure)
const importImageSchema = new mongoose.Schema({
  kind: { type: String, enum: ["cover", "inline"], required: true },
  blockIndex: { type: Number, default: null },   // index in blog.content for inline images
  figure: { type: Number, default: null },       // 1-based figure number for display
  prompt: { type: String, default: "" },
  status: { type: String, enum: ["done", "failed", "pending"], default: "pending" },
  url: { type: String, default: "" },
  error: { type: String, default: "" },
  attempts: { type: Number, default: 0 },
  // Queued to be regenerated (e.g. with a better model); the current image stays until the new one is ready
  redo: { type: Boolean, default: false },
  // How the current image got there. "previous" is legacy (undo was removed; replaced images are now deleted from ImageKit).
  // An empty url means the blog had no image before.
  source: { type: String, enum: ["", "ai", "upload"], default: "" },
  previous: {
    type: [{ url: { type: String, default: "" }, source: { type: String, default: "" }, replacedAt: { type: Date, default: Date.now } }],
    default: []
  },
  updatedAt: { type: Date, default: Date.now }
});

// One blog in a bulk import run
const importItemSchema = new mongoose.Schema({
  blog: { type: mongoose.Schema.Types.ObjectId, ref: "Blog", default: null },
  title: { type: String, required: true },
  slug: { type: String, default: "" },
  scheduledAt: { type: Date, default: null },
  saveStatus: { type: String, enum: ["saved", "failed"], default: "saved" },
  saveError: { type: String, default: "" },
  images: { type: [importImageSchema], default: [] }
});

/**
 * History of a bulk import / schedule run. Items are removed automatically once their
 * blog goes live (or is deleted), and a run with no items left is deleted.
 */
const importTaskSchema = new mongoose.Schema({
  label: { type: String, trim: true, default: "Bulk import" },
  source: { type: String, enum: ["bulk-import", "scan"], default: "bulk-import" },
  items: { type: [importItemSchema], default: [] }
}, { timestamps: true });

const ImportTask = mongoose.model("ImportTask", importTaskSchema);
export default ImportTask;
