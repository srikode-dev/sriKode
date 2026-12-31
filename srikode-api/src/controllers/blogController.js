import Blog from "../models/Blog.js";
import BlogAnalytics from "../models/BlogAnalytics.js";
import logger from "../config/logger.js";
import { emailSubscribersAboutPost } from "../services/emailOutbox.js";
import mongoose from "mongoose";
import { deleteUnusedImages, blogImageUrls } from "../services/imageCleanupService.js";
import { queueSocialShares, forgetUnsentShares } from "../services/social/index.js";
import { checkPreviewToken, withPreviewToken } from "../utils/previewToken.js";

// Helper to slugify a string with accent stripping, lowercasing, and clean hyphenation
const slugify = (text) => {
  if (!text) return "";
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove accent marks
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")   // remove all characters except lowercase letters, numbers, spaces, and hyphens
    .replace(/\s+/g, "-")           // replace spaces with hyphens
    .replace(/-+/g, "-")            // replace multiple hyphens with single hyphen
    .replace(/^-+|-+$/g, "");       // remove leading and trailing hyphens
};

// Helper to auto-generate Table of Contents from H2 headings in content blocks
const generateTableOfContents = (content) => {
  if (!Array.isArray(content)) return [];
  return content
    .filter(block => block.type === "heading" && block.level === 2 && block.text)
    .map(block => {
      const id = slugify(block.text);
      return { id, title: block.text };
    });
};

/**
 * Applies schedule rules to a create/update payload (mutates it).
 * - Publishing now clears any schedule.
 * - A future scheduledAt keeps the post as a draft until the scheduler publishes it.
 * - Empty/null scheduledAt cancels the schedule.
 * Returns an error message for invalid input, otherwise null.
 */
// The fields an admin may set on a post. Counters (views, helpful votes), the pause marker,
// the table of contents and dates are kept by the server and can't be overwritten by a save.
const EDITABLE_BLOG_FIELDS = [
  "slug", "title", "excerpt", "description", "socialCaption", "skipSocial", "coverImage", "coverImagePrompt",
  "category", "tags", "difficulty", "author", "seo", "content", "faq", "relatedPosts",
  "githubUrl", "liveUrl", "videoUrl", "isPublished", "scheduledAt", "isFeatured", "adsEnabled", "readingTime",
];
const pickBlogFields = (body = {}) => {
  const out = {};
  for (const key of EDITABLE_BLOG_FIELDS) if (Object.prototype.hasOwnProperty.call(body, key)) out[key] = body[key];
  return out;
};

const applyScheduleRules = (data) => {
  if (data.isPublished === true) {
    data.scheduledAt = null;
    data.pausedScheduleAt = null; // a paused post that is published by hand is no longer paused
    return null;
  }
  if (!("scheduledAt" in data)) return null;

  if (!data.scheduledAt) {
    data.scheduledAt = null;
    return null;
  }

  const date = new Date(data.scheduledAt);
  if (Number.isNaN(date.getTime())) return "Invalid schedule date.";
  if (date.getTime() <= Date.now()) return "Scheduled publish time must be in the future.";

  data.scheduledAt = date;
  data.pausedScheduleAt = null; // a new explicit schedule replaces a paused one
  data.isPublished = false;
  return null;
};

/**
 * Public: Get all published blogs
 * Supports pagination, search, category filtering, and tag filtering
 */
/**
 * POST /blogs/post/:slug/helpful  { vote: "yes" | "no", previous?: "yes" | "no" }
 * "Was this post helpful?" A reader changing their mind sends their earlier vote as previous.
 */
export const voteHelpful = async (req, res) => {
  try {
    const { vote, previous } = req.body || {};
    const field = { yes: "helpfulYes", no: "helpfulNo" };
    if (!field[vote] || (previous !== undefined && previous !== null && !field[previous])) {
      return res.status(400).json({ success: false, message: "Invalid vote." });
    }
    if (previous === vote) return res.status(200).json({ success: true });

    const blog = await Blog.findOne({ slug: String(req.params.slug), isPublished: true }).select("_id helpfulYes helpfulNo");
    if (!blog) return res.status(404).json({ success: false, message: "Post not found." });

    const inc = { [field[vote]]: 1 };
    if (previous && blog[field[previous]] > 0) inc[field[previous]] = -1;
    await Blog.updateOne({ _id: blog._id }, { $inc: inc });
    return res.status(200).json({ success: true, message: "Thanks for letting us know!" });
  } catch (error) {
    logger.error(`voteHelpful error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't save your vote." });
  }
};

export const getAllBlogsPublic = async (req, res) => {
  try {
    const { category, tag, search, page = 1, limit = 8 } = req.query;

    const query = { isPublished: true };

    // Reader input is matched as plain text, never as a pattern
    const plain = (v) => String(v).trim().slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    if (category) {
      query.category = { $regex: new RegExp(`^${plain(category)}$`, "i") };
    }

    if (tag) {
      query.tags = { $regex: new RegExp(`^${plain(tag)}$`, "i") };
    }

    if (search && String(search).trim()) {
      const q = plain(search);
      query.$or = [
        { title: { $regex: q, $options: "i" } },
        { excerpt: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } }
      ];
    }

    // Odd values (?page=0, ?page=abc, ?limit=-5) fall back to sensible ones instead of a server error
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(Math.max(1, parseInt(limit, 10) || 8), 100);
    const skipIndex = (safePage - 1) * safeLimit;

    // Fetch blogs sorted by published date (updatedAt or createdAt) descending
    const blogs = await Blog.find(query)
      .select("-content -faq -tableOfContents -seo") // Exclude heavy detail fields for listings
      .sort({ createdAt: -1 })
      .skip(skipIndex)
      .limit(safeLimit);

    const total = await Blog.countDocuments(query);

    return res.status(200).json({
      success: true,
      count: blogs.length,
      total,
      page: safePage,
      pages: Math.ceil(total / safeLimit),
      blogs,
    });
  } catch (error) {
    logger.error(`getAllBlogsPublic error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Public: Get featured blogs
 */
export const getFeaturedBlogs = async (req, res) => {
  try {
    const blogs = await Blog.find({ isPublished: true, isFeatured: true })
      .select("-content -faq -tableOfContents -seo")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      blogs,
    });
  } catch (error) {
    logger.error(`getFeaturedBlogs error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Public: Get a single blog by slug (and increment views)
 * Supports ?preview=true for previewing drafts
 */
export const getBlogBySlug = async (req, res) => {
  try {
    const { slug } = req.params;
    const { preview } = req.query;

    if (!slug) {
      return res.status(400).json({ success: false, message: "Slug is required" });
    }

    const decodedSlug = decodeURIComponent(slug);
    const cleanSlug = slugify(decodedSlug) || slugify(slug) || decodedSlug.toLowerCase().trim();

    // Query condition: match clean slug, decoded slug, or raw trimmed slug
    const query = {
      $or: [
        { slug: cleanSlug },
        { slug: decodedSlug.trim() },
        { slug: slug.trim() }
      ]
    };

    // If 24-char hex string, also allow matching by _id
    if (/^[0-9a-fA-F]{24}$/.test(slug)) {
      query.$or.push({ _id: slug });
    }

    // Unpublished posts are only shown with a valid signed preview token (see utils/previewToken.js)
    if (!preview) {
      query.isPublished = true;
    }

    const blog = await Blog.findOne(query)
      .populate({
        path: "relatedPosts",
        match: { isPublished: true },
        select: "title slug coverImage excerpt category readingTime createdAt"
      });

    if (!blog || (!blog.isPublished && !checkPreviewToken(blog._id, preview))) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    // Views are counted by the reader's browser (POST /analytics/hit), not here: this endpoint is also
    // called by the website's server for SEO tags and by crawlers, which made views double and mostly "US".

    return res.status(200).json({
      success: true,
      blog,
    });
  } catch (error) {
    logger.error(`getBlogBySlug error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: Get all blogs (drafts + published) with full meta
 */
export const getAllBlogsAdmin = async (req, res) => {
  try {
    const blogs = await Blog.find({})
      .select("title slug excerpt tags category coverImage isPublished scheduledAt pausedScheduleAt isFeatured adsEnabled viewCount helpfulYes helpfulNo readingTime createdAt updatedAt")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      blogs: blogs.map(withPreviewToken), // drafts get a signed preview link
    });
  } catch (error) {
    logger.error(`getAllBlogsAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: Get single blog by ID
 */
export const getBlogByIdAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findById(id);

    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    return res.status(200).json({
      success: true,
      blog,
    });
  } catch (error) {
    logger.error(`getBlogByIdAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: Create a new blog (Draft or Published)
 */
export const createBlogAdmin = async (req, res) => {
  try {
    const { title, excerpt, category, slug: customSlug, isPublished } = req.body;

    if (!title || !excerpt || !category) {
      return res.status(400).json({
        success: false,
        message: "Title, excerpt, and category are required to create an article"
      });
    }

    // Auto-generate a unique clean slug from custom slug or title
    let baseSlug = slugify(customSlug || title);
    if (!baseSlug) {
      baseSlug = `article-${Date.now().toString(36)}`;
    }

    let slug = baseSlug;
    let slugExists = await Blog.findOne({ slug });
    let counter = 1;
    
    while (slugExists) {
      slug = `${baseSlug}-${counter}`;
      slugExists = await Blog.findOne({ slug });
      counter++;
    }

    const blogData = {
      ...pickBlogFields(req.body),
      slug,
      isPublished: typeof isPublished === "boolean" ? isPublished : false,
      tableOfContents: generateTableOfContents(req.body.content || [])
    };

    const scheduleError = applyScheduleRules(blogData);
    if (scheduleError) {
      return res.status(400).json({ success: false, message: scheduleError });
    }

    const newBlog = await Blog.create(blogData);

    logger.info(`New blog created: "${newBlog.title}" (slug: ${newBlog.slug}, published: ${newBlog.isPublished})`);

    // If published immediately, notify subscribers asynchronously
    if (newBlog.isPublished) {
      queueSocialShares(newBlog._id, "publish");
      await emailSubscribersAboutPost(newBlog._id);
    }

    return res.status(201).json({
      success: true,
      message: newBlog.isPublished
        ? "Blog published successfully"
        : newBlog.scheduledAt
        ? "Blog scheduled successfully"
        : "Blog draft created successfully",
      blog: withPreviewToken(newBlog),
    });
  } catch (error) {
    logger.error(`createBlogAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message || "Server Error" });
  }
};

/**
 * Admin: Update a blog
 */
export const updateBlogAdmin = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = pickBlogFields(req.body);

    const blog = await Blog.findById(id);

    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    // Slug management:
    // If a custom slug is provided and differs from current blog.slug
    if (updateData.slug && slugify(updateData.slug) !== blog.slug) {
      let baseSlug = slugify(updateData.slug);
      let slug = baseSlug;
      let slugExists = await Blog.findOne({ slug, _id: { $ne: id } });
      let counter = 1;

      while (slugExists) {
        slug = `${baseSlug}-${counter}`;
        slugExists = await Blog.findOne({ slug, _id: { $ne: id } });
        counter++;
      }
      updateData.slug = slug;
    } else if (updateData.title && updateData.title !== blog.title && (!blog.slug || !blog.isPublished)) {
      let baseSlug = slugify(updateData.title);
      let slug = baseSlug;
      let slugExists = await Blog.findOne({ slug, _id: { $ne: id } });
      let counter = 1;

      while (slugExists) {
        slug = `${baseSlug}-${counter}`;
        slugExists = await Blog.findOne({ slug, _id: { $ne: id } });
        counter++;
      }
      updateData.slug = slug;
    }

    // Automatically rebuild Table of Contents if content is modified
    if (updateData.content) {
      updateData.tableOfContents = generateTableOfContents(updateData.content);
    }

    const scheduleError = applyScheduleRules(updateData);
    if (scheduleError) {
      return res.status(400).json({ success: false, message: scheduleError });
    }

    const updatedBlog = await Blog.findByIdAndUpdate(
      id,
      { $set: updateData },
      { new: true, runValidators: true }
    );

    // If it was just published (Draft -> Published), notify subscribers asynchronously
    if (updateData.isPublished === true && blog.isPublished === false) {
      queueSocialShares(updatedBlog._id, "publish");
      await emailSubscribersAboutPost(updatedBlog._id);
    }

    // Images taken off the blog in this save are deleted from ImageKit (unless used elsewhere)
    const kept = new Set(blogImageUrls(updatedBlog));
    const dropped = blogImageUrls(blog).filter((url) => !kept.has(url));
    if (dropped.length) await deleteUnusedImages(dropped, { reason: `edited "${updatedBlog.slug}"` });

    logger.info(`Blog updated by admin: "${updatedBlog.title}" (slug: ${updatedBlog.slug}, published: ${updatedBlog.isPublished})`);

    return res.status(200).json({
      success: true,
      message: "Blog updated successfully",
      blog: withPreviewToken(updatedBlog),
    });
  } catch (error) {
    logger.error(`updateBlogAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message || "Server Error" });
  }
};

/**
 * Admin: Delete a blog
 */
export const deleteBlogAdmin = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findById(id);

    if (!blog) {
      return res.status(404).json({ success: false, message: "Blog not found" });
    }

    await Blog.findByIdAndDelete(id);
    await forgetUnsentShares([blog._id]);
    const images = await deleteUnusedImages(blogImageUrls(blog), { reason: `deleted "${blog.slug}"` });

    logger.info(`Blog deleted by admin: "${blog.title}" (${images.deleted} image(s) removed from ImageKit)`);

    return res.status(200).json({
      success: true,
      message: "Blog deleted successfully",
      imagesDeleted: images.deleted,
    });
  } catch (error) {
    logger.error(`deleteBlogAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};

/**
 * Admin: delete several blogs at once. Body: { ids: string[] } (max 200).
 * Also removes them from the bulk-import history.
 */
export const deleteManyBlogsAdmin = async (req, res) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.filter((id) => mongoose.Types.ObjectId.isValid(id)) : [];
    if (!ids.length) return res.status(400).json({ success: false, message: "No valid blog ids given." });
    if (ids.length > 200) return res.status(400).json({ success: false, message: "Delete at most 200 blogs at a time." });

    const blogs = await Blog.find({ _id: { $in: ids } }).select("_id title slug isPublished coverImage content").lean();
    const found = blogs.map((b) => b._id);
    const result = await Blog.deleteMany({ _id: { $in: found } });
    await forgetUnsentShares(found);

    const images = await deleteUnusedImages(blogs.flatMap(blogImageUrls), { reason: `bulk delete of ${blogs.length} blog(s)` });

    const live = blogs.filter((b) => b.isPublished).length;
    logger.warn(`Bulk delete by admin: ${result.deletedCount} blog(s) (${live} were live): ${blogs.map((b) => b.title).join(" | ").slice(0, 500)}`);
    return res.status(200).json({ success: true, deleted: result.deletedCount, ids: found, imagesDeleted: images.deleted });
  } catch (error) {
    logger.error(`deleteManyBlogsAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Bulk delete failed." });
  }
};

/**
 * Admin: Get aggregated blog analytics
 */
export const getAnalyticsAdmin = async (req, res) => {
  try {
    // 1. Group by Date for the Line Chart (e.g., last 30 days)
    const dailyViews = await BlogAnalytics.aggregate([
      {
        $group: {
          _id: "$date",
          views: { $sum: "$views" }
        }
      },
      { $sort: { _id: 1 } } // Sort by date ascending (assuming DD-MM-YYYY formats properly when string sorted if we enforce format, wait DD-MM-YYYY sorts by day first. Let's fix that in frontend or return raw data).
    ]);

    // 2. Group by Country for Demographic Distribution
    const countryViews = await BlogAnalytics.aggregate([
      {
        $group: {
          _id: "$country",
          views: { $sum: "$views" }
        }
      },
      { $sort: { views: -1 } }
    ]);

    // 3. Group by City for Top Metros
    const cityViews = await BlogAnalytics.aggregate([
      {
        $match: { city: { $ne: "Unknown" } }
      },
      {
        $group: {
          _id: { city: "$city", country: "$country" },
          views: { $sum: "$views" }
        }
      },
      { $sort: { views: -1 } },
      { $limit: 15 }
    ]);

    return res.status(200).json({
      success: true,
      dailyViews,
      countryViews: countryViews.map((c) => ({
        country: c._id || "Unknown",
        _id: c._id || "Unknown",
        views: c.views || 0,
      })),
      cityViews: cityViews.map((c) => ({
        city: c._id.city,
        country: c._id.country,
        views: c.views || 0,
      })),
    });
  } catch (error) {
    logger.error(`getAnalyticsAdmin error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Server Error" });
  }
};
