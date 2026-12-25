import Blog from "../models/Blog.js";
import BlogAnalytics from "../models/BlogAnalytics.js";
import Comment from "../models/Comment.js";
import Contact from "../models/Contact.js";
import logger from "../config/logger.js";

/**
 * Admin: Get aggregated dashboard analytics
 */
/** Admin: what's waiting for a reply, for the sidebar badges. Two quick counts. */
export const getBadges = async (req, res) => {
  try {
    const [pendingComments, unreadContacts] = await Promise.all([
      Comment.countDocuments({ isApproved: false }),
      Contact.countDocuments({ isRead: false })
    ]);
    return res.status(200).json({ success: true, pendingComments, unreadContacts });
  } catch (error) {
    logger.error(`getBadges error: ${error.message}`);
    return res.status(500).json({ success: false, message: "Couldn't load counts." });
  }
};

export const getAdminAnalytics = async (req, res) => {
  try {
    // 1. Gather counts & sums in parallel
    const [
      totalBlogs,
      publishedBlogs,
      totalComments,
      pendingComments,
      unreadContacts,
      recentContacts,
      recentComments,
      popularPosts
    ] = await Promise.all([
      Blog.countDocuments(),
      Blog.countDocuments({ isPublished: true }),
      Comment.countDocuments(),
      Comment.countDocuments({ isApproved: false }),
      Contact.countDocuments({ isRead: false }),
      
      // Top 5 recent contact messages
      Contact.find({})
        .select("name subject email isRead createdAt")
        .sort({ createdAt: -1 })
        .limit(5),

      // Top 5 recent comments with populated parent blog info
      Comment.find({})
        .populate("blogId", "title slug")
        .sort({ createdAt: -1 })
        .limit(5),

      // Top 8 popular blogs by views (the dashboard's "Most read" list)
      Blog.find({})
        .select("title slug viewCount category coverImage isPublished createdAt")
        .sort({ viewCount: -1 })
        .limit(8)
    ]);

    const draftBlogs = totalBlogs - publishedBlogs;

    // 2. Sum up total viewCounts across all blogs
    const viewStats = await Blog.aggregate([
      {
        $group: {
          _id: null,
          totalViews: { $sum: "$viewCount" }
        }
      }
    ]);
    const totalViews = viewStats.length > 0 ? viewStats[0].totalViews : 0;

    // 3. Group posts count per category
    const categoryStats = await Blog.aggregate([
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 }
        }
      },
      {
        $sort: { count: -1 }
      }
    ]);

    // 4. Group by Country for Demographics
    const countryViews = await BlogAnalytics.aggregate([
      {
        $group: {
          _id: "$country",
          views: { $sum: "$views" }
        }
      },
      {
        $sort: { views: -1 }
      },
      {
        $limit: 10
      }
    ]);

    return res.status(200).json({
      success: true,
      analytics: {
        summary: {
          totalBlogs,
          publishedBlogs,
          draftBlogs,
          totalViews,
          totalComments,
          pendingComments,
          unreadContacts
        },
        popularPosts,
        categories: categoryStats.map(c => ({
          name: c._id || "Uncategorized",
          count: c.count
        })),
        demographics: {
          countryViews: countryViews.map(c => ({
            country: c._id || "Unknown",
            _id: c._id || "Unknown",
            views: c.views || 0
          }))
        },
        recentActivity: {
          comments: recentComments,
          contacts: recentContacts
        }
      }
    });
  } catch (error) {
    logger.error(`getAdminAnalytics error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Server Error during analytics aggregation"
    });
  }
};
