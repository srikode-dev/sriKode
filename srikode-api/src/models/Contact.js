import mongoose from "mongoose";

// Lengths leave room for the escaping done on input; the form checks (utils/formCheck.js) set the real limits
const contactSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 300
  },
  email: {
    type: String,
    required: true,
    trim: true,
    maxlength: 254,
    lowercase: true
  },
  subject: {
    type: String,
    required: true,
    trim: true,
    maxlength: 600
  },
  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 15000
  },
  isRead: {
    type: Boolean,
    default: false,
    index: true
  }
}, {
  timestamps: true
});

contactSchema.index({ createdAt: -1 });

const Contact = mongoose.model("Contact", contactSchema);
export default Contact;
