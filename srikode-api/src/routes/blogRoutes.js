import express from "express";
import {
  getAllBlogsPublic,
  getFeaturedBlogs,
  getBlogBySlug,
  getAllBlogsAdmin,
  getBlogByIdAdmin,
  createBlogAdmin,
  updateBlogAdmin,
  deleteBlogAdmin,
  getAnalyticsAdmin,
  deleteManyBlogsAdmin,
  voteHelpful
} from "../controllers/blogController.js";
import { voteLimiter } from "../middlewares/rateLimiter.js";
import multer from "multer";
import {
  getImageKitAuthParams,
  convertAndUploadImage
} from "../controllers/imagekitController.js";
import { listImageSlots, saveImageSlots } from "../controllers/imageStudioController.js";
import { getScheduleSlots, saveScheduleSlots } from "../controllers/scheduleSlotsController.js";
import {
  getUpcomingSummary,
  backupUpcoming,
  pauseAllScheduled,
  resumeAllScheduled,
  shiftUpcoming,
  spreadUpcoming,
  deleteAllUpcoming
} from "../controllers/scheduleAdminController.js";
import { checkDraft, checkOverview } from "../controllers/contentCheckController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { publishScheduledMiddleware } from "../services/scheduleService.js";
import { validId } from "../middlewares/validId.js";

const router = express.Router();
// Every :id in these routes is a database id; malformed ones get a 400 before any lookup
router.param("id", validId);

// In-memory upload for server-side WebP conversion. 4MB stays under Vercel's 4.5MB body limit.
const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => cb(null, /^image\/(png|jpe?g|webp|gif|avif)$/.test(file.mimetype))
});

const handleImageUpload = (req, res, next) => {
  imageUpload.single("image")(req, res, (err) => {
    if (err) {
      const tooLarge = err.code === "LIMIT_FILE_SIZE";
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge ? "Image is too large (max 4MB after cropping)." : err.message
      });
    }
    next();
  });
};

// Posts whose time has come are published by publishScheduledMiddleware, which runs on the public
// reading routes below and, after the login check, on the admin routes (not for unauthenticated admin calls)

// --- PUBLIC ROUTES ---

/**
 * @swagger
 * /blogs:
 *   get:
 *     summary: List published blogs
 *     description: Returns paginated published blog posts with optional category, tag, and search filtering.
 *     tags: [Blogs]
 *     parameters:
 *       - in: query
 *         name: category
 *         schema: { type: string }
 *         description: Filter by category (case-insensitive)
 *       - in: query
 *         name: tag
 *         schema: { type: string }
 *         description: Filter by tag (case-insensitive)
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Search in title and excerpt
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 8, maximum: 100 }
 *     responses:
 *       200:
 *         description: Paginated list of published blogs
 */
router.get("/", publishScheduledMiddleware, getAllBlogsPublic);

/**
 * @swagger
 * /blogs/featured:
 *   get:
 *     summary: List featured blogs
 *     tags: [Blogs]
 *     responses:
 *       200:
 *         description: List of featured published blogs
 */
router.get("/featured", publishScheduledMiddleware, getFeaturedBlogs);

/**
 * @swagger
 * /blogs/post/{slug}:
 *   get:
 *     summary: Get a single blog by slug
 *     description: Fetches full blog content by slug and increments view analytics. Pass `?preview=true` to preview unpublished drafts.
 *     tags: [Blogs]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: preview
 *         schema: { type: boolean }
 *         description: Set to true to preview draft posts
 *     responses:
 *       200:
 *         description: Full blog post
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 blog: { $ref: "#/components/schemas/Blog" }
 *       404:
 *         description: Blog not found
 */
router.get("/post/:slug", publishScheduledMiddleware, getBlogBySlug); // /api/v1/blogs/post/:slug

/**
 * @swagger
 * /blogs/post/{slug}/helpful:
 *   post:
 *     summary: Reader vote on whether a post was helpful
 *     tags: [Blogs]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               vote: { type: string, enum: [yes, no] }
 *               previous: { type: string, enum: [yes, no], description: "The reader's earlier vote, when changing it" }
 *     responses:
 *       200: { description: Counted }
 *       404: { description: Post not found }
 */
router.post("/post/:slug/helpful", voteLimiter, voteHelpful);

// --- ADMIN ROUTES ---
// Protect all routes below with Authentication and Role Check
router.use(isAuthenticated, authorizeRoles("admin"), publishScheduledMiddleware);

/**
 * @swagger
 * /blogs/admin/imagekit/auth:
 *   get:
 *     summary: Get ImageKit upload auth parameters
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: ImageKit signature, token, and expire parameters
 *       401:
 *         description: Unauthorized
 */
router.get("/admin/imagekit/auth", getImageKitAuthParams);

/**
 * @swagger
 * /blogs/admin/upload-image:
 *   post:
 *     summary: Upload and convert image to WebP
 *     description: Accepts a PNG/JPEG/WebP/GIF/AVIF image (max 4MB), optimizes it to WebP with Sharp, and uploads to ImageKit.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       200:
 *         description: Uploaded WebP image URL and dimensions
 *       400:
 *         description: Missing or invalid image file
 *       413:
 *         description: File exceeds 4MB limit
 */
router.post("/admin/upload-image", handleImageUpload, convertAndUploadImage);

/**
 * @swagger
 * /blogs/admin/image-studio:
 *   get:
 *     summary: Every image slot (cover and figures) of every post, to fill images on one screen
 *     description: A slot is listed when it has a prompt or is missing its image. Scheduled posts come first, soonest first.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: show
 *         schema: { type: string, enum: [missing, all], default: missing }
 *     responses:
 *       200:
 *         description: "{ posts: [{ blogId, title, slug, status, goLiveAt, slots: [...] }], totals }"
 *   post:
 *     summary: Save many images at once (URLs from /blogs/admin/upload-image)
 *     description: Replaced images are deleted from ImageKit unless something else still uses them.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               items:
 *                 type: array
 *                 maxItems: 200
 *                 items:
 *                   type: object
 *                   properties:
 *                     blogId: { type: string }
 *                     slot: { type: string, description: '"cover" or "block-<index>" (position of the image block in the post)' }
 *                     url: { type: string }
 *     responses:
 *       200:
 *         description: "{ saved, failed, results, oldImagesDeleted }"
 */
/**
 * @swagger
 * /blogs/admin/schedule-slots:
 *   get:
 *     summary: Publishing slots (e.g. Morning 10:00, Evening 16:00, IST)
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ slots: [{ id, name, time }] }"
 *   put:
 *     summary: Save publishing slots; optionally move queued posts when a slot's time changes
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               slots:
 *                 type: array
 *                 items: { type: object, properties: { id: { type: string }, name: { type: string }, time: { type: string, example: "16:00" } } }
 *               moveQueued: { type: boolean }
 *     responses:
 *       200:
 *         description: "{ slots, moved }"
 */
router.get("/admin/schedule-slots", getScheduleSlots);
router.put("/admin/schedule-slots", saveScheduleSlots);

router.get("/admin/image-studio", listImageSlots);
router.post("/admin/image-studio", saveImageSlots);

/**
 * @swagger
 * /blogs/admin/scheduled/summary:
 *   get:
 *     summary: Counts of scheduled and paused (not yet live) posts
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ scheduled, paused, next }"
 */
router.get("/admin/scheduled/summary", getUpcomingSummary);

/**
 * @swagger
 * /blogs/admin/scheduled/backup:
 *   get:
 *     summary: Download all upcoming posts as JSON
 *     description: Scheduled and paused posts as a JSON array that the admin Bulk Import page can re-import.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: JSON array of posts
 */
router.get("/admin/scheduled/backup", backupUpcoming);

/**
 * @swagger
 * /blogs/admin/scheduled/pause:
 *   post:
 *     summary: Pause all scheduled posts
 *     description: Nothing goes live; each post keeps its time so Resume can restore it.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ paused: number }"
 */
router.post("/admin/scheduled/pause", pauseAllScheduled);

/**
 * @swagger
 * /blogs/admin/scheduled/resume:
 *   post:
 *     summary: Resume paused posts at their original times
 *     description: Posts whose time has already passed stay paused and are listed as overdue.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ resumed: number, overdue: [] }"
 */
router.post("/admin/scheduled/resume", resumeAllScheduled);

/**
 * @swagger
 * /blogs/admin/scheduled/shift:
 *   post:
 *     summary: Move upcoming posts by a number of days
 *     description: "Body { days, time? }. Keeps each post's time of day; with time, only that slot moves. Paused posts move and stay paused."
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ moved: number, skipped: [] }"
 */
router.post("/admin/scheduled/shift", shiftUpcoming);

/**
 * @swagger
 * /blogs/admin/scheduled/spread:
 *   post:
 *     summary: Re-plan the queue into the chosen daily slots
 *     description: "Body { start: YYYY-MM-DD, times: [HH:mm], includePaused? }. Keeps the current order, fills each chosen time day after day."
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ moved: number, first, last }"
 */
router.post("/admin/scheduled/spread", spreadUpcoming);

/**
 * @swagger
 * /blogs/admin/scheduled/delete-all:
 *   post:
 *     summary: Permanently delete all upcoming posts
 *     description: Deletes every scheduled or paused post that is not live. Live posts and plain drafts are never touched. Requires confirm DELETE.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [confirm]
 *             properties:
 *               confirm: { type: string, enum: [DELETE] }
 *     responses:
 *       200:
 *         description: "{ deleted: number }"
 *       400:
 *         description: Missing confirmation
 */
router.post("/admin/scheduled/delete-all", deleteAllUpcoming);

/**
 * @swagger
 * /blogs/admin/posts/bulk-delete:
 *   post:
 *     summary: Delete several blogs at once
 *     description: Permanently deletes up to 200 blogs by id and removes them from the bulk-import history.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ids]
 *             properties:
 *               ids: { type: array, items: { type: string }, maxItems: 200 }
 *     responses:
 *       200:
 *         description: "{ deleted: number, ids: string[] }"
 *       400:
 *         description: No valid ids, or more than 200
 */
router.post("/admin/posts/bulk-delete", deleteManyBlogsAdmin);

/**
 * @swagger
 * /blogs/admin/analytics:
 *   get:
 *     summary: Get blog traffic analytics
 *     description: Returns daily views, country demographics, and top metro cities.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Aggregated blog analytics
 */
router.get("/admin/analytics", getAnalyticsAdmin);

/**
 * @swagger
 * /blogs/admin/all:
 *   get:
 *     summary: List all blogs (admin)
 *     description: Returns all drafts, scheduled posts, and published blogs.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Array of all blog metadata
 */
router.get("/admin/all", getAllBlogsAdmin);

/**
 * @swagger
 * /blogs/admin/content-check:
 *   post:
 *     summary: Check a post for originality (against our own posts), quality and search basics
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/Blog" }
 *     responses:
 *       200:
 *         description: Report with score, checks, closest own posts and phrases to search on the web
 */
router.post("/admin/content-check", checkDraft);

/**
 * @swagger
 * /blogs/admin/content-check/overview:
 *   get:
 *     summary: Score every post, worst first
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: One row per post
 */
router.get("/admin/content-check/overview", checkOverview);

/**
 * @swagger
 * /blogs/admin/post/{id}:
 *   get:
 *     summary: Get blog by ID (admin)
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Full blog document
 *       404:
 *         description: Blog not found
 */
router.get("/admin/post/:id", getBlogByIdAdmin);

/**
 * @swagger
 * /blogs/admin/post:
 *   post:
 *     summary: Create a new blog post
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/BlogInput" }
 *     responses:
 *       201:
 *         description: Blog created successfully
 *       400:
 *         description: Validation or schedule error
 */
router.post("/admin/post", createBlogAdmin);

/**
 * @swagger
 * /blogs/admin/post/{id}:
 *   put:
 *     summary: Update an existing blog post
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: "#/components/schemas/BlogInput" }
 *     responses:
 *       200:
 *         description: Blog updated successfully
 *       404:
 *         description: Blog not found
 */
router.put("/admin/post/:id", updateBlogAdmin);

/**
 * @swagger
 * /blogs/admin/post/{id}:
 *   delete:
 *     summary: Delete a blog post
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Blog deleted successfully
 *       404:
 *         description: Blog not found
 */
router.delete("/admin/post/:id", deleteBlogAdmin);

export default router;
