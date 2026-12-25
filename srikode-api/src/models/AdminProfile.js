import mongoose from "mongoose";

/**
 * The admin's own profile (singleton, key "default"), shown only inside the admin panel:
 * the name and photo in the header and sidebar. It is separate from the public About page
 * (SiteConfig.about) and from the author box on posts (SiteConfig.author).
 * The login email stays in the environment variables and is not stored here.
 */
const adminProfileSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    name: { type: String, default: "", maxlength: 80, trim: true },
    title: { type: String, default: "", maxlength: 120, trim: true },
    bio: { type: String, default: "", maxlength: 500, trim: true },
    phone: { type: String, default: "", maxlength: 30, trim: true },
    location: { type: String, default: "", maxlength: 80, trim: true },
    avatar: { type: String, default: "", maxlength: 500 }
  },
  { timestamps: true }
);

const AdminProfile = mongoose.model("AdminProfile", adminProfileSchema);
export default AdminProfile;
