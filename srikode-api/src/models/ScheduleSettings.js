import mongoose from "mongoose";

// Publishing slots (e.g. Morning 10:00, Evening 16:00), times in IST. One settings document.
const slotSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 40 },
    time: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ } // "HH:mm" IST
  },
  { _id: false }
);

const scheduleSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    slots: { type: [slotSchema], default: () => [{ id: "morning", name: "Morning", time: "10:00" }] }
  },
  { timestamps: true }
);

export default mongoose.models.ScheduleSettings || mongoose.model("ScheduleSettings", scheduleSettingsSchema);
