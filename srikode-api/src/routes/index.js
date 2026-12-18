import express from "express";
import authRoutes from "./authRoutes.js";
import blogRoutes from "./blogRoutes.js";
import commentRoutes from "./commentRoutes.js";
import videoRoutes from "./videoRoutes.js";
import contactRoutes from "./contactRoutes.js";
import analyticsRoutes from "./analyticsRoutes.js";
import newsletterRoutes from "./newsletterRoutes.js";
import cmsRoutes from "./cmsRoutes.js";
import cronRoutes from "./cronRoutes.js";
import socialRoutes from "./socialRoutes.js";

const router = express.Router();

router.use("/auth", authRoutes);
router.use("/blogs", blogRoutes);
router.use("/comments", commentRoutes);
router.use("/videos", videoRoutes);
router.use("/contact", contactRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/newsletter", newsletterRoutes);
router.use("/cms", cmsRoutes);
router.use("/cron", cronRoutes);
router.use("/social", socialRoutes);

export default router;