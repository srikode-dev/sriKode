import mongoose from "mongoose";

/** Bot and crawler page requests per day, by bot. Logged by the website's server for every page a bot opens. */
const botDailySchema = new mongoose.Schema(
  {
    day: { type: String, required: true }, // IST "YYYY-MM-DD"
    name: { type: String, required: true },
    category: { type: String, required: true },
    hits: { type: Number, default: 0 },
    lastPath: { type: String, default: "" },
    lastAt: { type: Date, default: Date.now }
  },
  { versionKey: false }
);

botDailySchema.index({ day: 1, name: 1 }, { unique: true });

export default mongoose.model("BotDaily", botDailySchema);
