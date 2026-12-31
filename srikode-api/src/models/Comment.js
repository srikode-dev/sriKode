import mongoose from "mongoose";

// Lengths leave room for the escaping done on input; the form checks (utils/formCheck.js) set the real limits
const commentSchema = new mongoose.Schema({
  blogId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Blog",
    required: true,
    index: true
  },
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
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 15000
  },
  isApproved: {
    type: Boolean,
    default: false,
    index: true
  }
}, {
  timestamps: true
});

const Comment = mongoose.model("Comment", commentSchema);
export default Comment;
