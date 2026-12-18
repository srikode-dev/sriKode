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
  deleteManyBlogsAdmin
} from "../controllers/blogController.js";
import multer from "multer";
import {
  getImageKitAuthParams,
  convertAndUploadImage,
  generateAndUploadImage,
  getImageGenStatus
} from "../controllers/imagekitController.js";
import {
  listImportTasks,
  createImportTask,
  addImportItem,
  retryImportImage,
  scanMissingImages,
  deleteImportItem,
  deleteImportTask,
  attachImportImage,
  runAutofillNow,
  queueImageRedo
} from "../controllers/importTaskController.js";
import {
  getUpcomingSummary,
  backupUpcoming,
  pauseAllScheduled,
  resumeAllScheduled,
  deleteAllUpcoming
} from "../controllers/scheduleAdminController.js";
import { isAuthenticated, authorizeRoles } from "../middlewares/auth.js";
import { publishScheduledMiddleware } from "../services/scheduleService.js";

const router = express.Router();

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

// Publish any scheduled posts that are due before serving public or admin reads
router.use(publishScheduledMiddleware);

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
router.get("/", getAllBlogsPublic);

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
router.get("/featured", getFeaturedBlogs);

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
router.get("/post/:slug", getBlogBySlug); // /api/v1/blogs/post/:slug

// --- ADMIN ROUTES ---
// Protect all routes below with Authentication and Role Check
router.use(isAuthenticated, authorizeRoles("admin"));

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
 * /blogs/admin/generate-image/status:
 *   get:
 *     summary: Check whether AI image generation is configured
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ configured: boolean, provider: string }"
 */
router.get("/admin/generate-image/status", getImageGenStatus);

/**
 * @swagger
 * /blogs/admin/generate-image:
 *   post:
 *     summary: Generate an image from a prompt with AI and upload it
 *     description: Generates an image with Cloudflare Workers AI (free tier), crops it to 1200x630 (cover) or 1200x800 (inline), converts it to WebP and uploads it to ImageKit.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [prompt]
 *             properties:
 *               prompt: { type: string, maxLength: 2048 }
 *               name: { type: string, description: "Base file name, e.g. the blog slug" }
 *               kind: { type: string, enum: [cover, inline], default: cover }
 *     responses:
 *       200:
 *         description: Uploaded WebP image URL and dimensions
 *       400:
 *         description: Missing prompt or invalid kind
 *       429:
 *         description: Daily free image quota reached
 *       503:
 *         description: AI image generation not configured
 */
router.post("/admin/generate-image", generateAndUploadImage);

/**
 * @swagger
 * /blogs/admin/import-tasks:
 *   get:
 *     summary: List bulk import history
 *     description: Returns bulk import runs with each blog's image status. Blogs that are live or deleted are removed automatically, and images added later in the editor are marked done.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Import runs, newest first
 *   post:
 *     summary: Start a bulk import history run
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               label: { type: string }
 *     responses:
 *       201:
 *         description: Created run
 */
router.get("/admin/import-tasks", listImportTasks);
router.post("/admin/import-tasks", createImportTask);

/**
 * @swagger
 * /blogs/admin/import-tasks/scan:
 *   post:
 *     summary: Track scheduled blogs that are missing images
 *     description: Creates a history run for scheduled, not-yet-live blogs with missing cover or in-article images that are not already tracked.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Nothing to track
 *       201:
 *         description: Created run
 */
router.post("/admin/import-tasks/scan", scanMissingImages);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}:
 *   delete:
 *     summary: Delete a bulk import run from history (blogs are not touched)
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Deleted
 */
router.delete("/admin/import-tasks/:id", deleteImportTask);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}/items:
 *   post:
 *     summary: Record one blog's result in a bulk import run
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Recorded item
 */
router.post("/admin/import-tasks/:id/items", addImportItem);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}/items/{itemId}:
 *   delete:
 *     summary: Remove one blog from a bulk import run's history
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: itemId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Removed
 */
router.delete("/admin/import-tasks/:id/items/:itemId", deleteImportItem);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}/items/{itemId}/images/{imageId}/retry:
 *   post:
 *     summary: Retry one missing or failed AI image
 *     description: Generates the image again and attaches it to the blog (cover or in-article figure).
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: itemId, required: true, schema: { type: string } }
 *       - { in: path, name: imageId, required: true, schema: { type: string } }
 *     responses:
 *       200:
 *         description: Image generated and attached; returns the updated item
 *       429:
 *         description: Daily free image quota reached
 *       502:
 *         description: Generation failed; returns the updated item with the error
 */
router.post("/admin/import-tasks/:id/items/:itemId/images/:imageId/retry", retryImportImage);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}/items/{itemId}/images/{imageId}/attach:
 *   post:
 *     summary: Attach an image you uploaded yourself
 *     description: Sets an already-uploaded image URL (from /blogs/admin/upload-image) as the blog's cover or in-article figure and marks it done in history.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: itemId, required: true, schema: { type: string } }
 *       - { in: path, name: imageId, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [url]
 *             properties:
 *               url: { type: string }
 *     responses:
 *       200:
 *         description: Attached; returns the updated item
 */
router.post("/admin/import-tasks/:id/items/:itemId/images/:imageId/attach", attachImportImage);

/**
 * @swagger
 * /blogs/admin/import-tasks/autofill:
 *   post:
 *     summary: Generate missing images now, earliest go-live first
 *     description: Runs the same earliest-first fill as the daily job, for up to ~25 seconds or until the free quota runs out.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: "{ summary: { generated, failed, remaining, stoppedBy } }"
 */
router.post("/admin/import-tasks/autofill", runAutofillNow);

/**
 * @swagger
 * /blogs/admin/import-tasks/{id}/redo:
 *   post:
 *     summary: Queue images to be regenerated
 *     description: Marks images of a run (or one blog / one image) to be regenerated, e.g. with a better AI model. Current images stay on the blogs until replaced.
 *     tags: [Blogs]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               itemId: { type: string }
 *               imageId: { type: string }
 *     responses:
 *       200:
 *         description: "{ queued: number, task }"
 */
router.post("/admin/import-tasks/:id/redo", queueImageRedo);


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
