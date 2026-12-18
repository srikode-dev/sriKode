import ImageKit from "imagekit";
import sharp from "sharp";
import { IMAGEKIT_PUBLIC_KEY, IMAGEKIT_PRIVATE_KEY, IMAGEKIT_URL_ENDPOINT } from "../config/envConfig.js";
import logger from "../config/logger.js";
import { generateImageBuffer, isImageGenConfigured } from "../services/imageGenService.js";

let imagekit = null;

// Initialize ImageKit instance only if env keys are present
try {
  if (IMAGEKIT_PUBLIC_KEY && IMAGEKIT_PRIVATE_KEY && IMAGEKIT_URL_ENDPOINT) {
    imagekit = new ImageKit({
      publicKey: IMAGEKIT_PUBLIC_KEY,
      privateKey: IMAGEKIT_PRIVATE_KEY,
      urlEndpoint: IMAGEKIT_URL_ENDPOINT
    });
  } else {
    logger.warn("ImageKit variables are missing from environment config. Image uploads will fail.");
  }
} catch (error) {
  logger.error(`Error initializing ImageKit SDK: ${error.message}`);
}

// Shared SDK instance for other services (e.g. image cleanup); null when ImageKit is not configured
export const getImageKitClient = () => imagekit;

/**
 * Generate authentication parameters for client-side uploads directly to ImageKit CDN.
 * Protected by admin authentication.
 */
export const getImageKitAuthParams = (req, res) => {
  try {
    if (!imagekit) {
      return res.status(500).json({
        success: false,
        message: "ImageKit service not configured on the server."
      });
    }

    const authParams = imagekit.getAuthenticationParameters();
    return res.status(200).json(authParams);
  } catch (error) {
    logger.error(`getImageKitAuthParams error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

// WebP output settings: max 1920px wide (enough for the 800px article column on 2x screens),
// quality 80 with the slowest/best encoder effort keeps text & diagrams crisp at a fraction of the size.
const WEBP_MAX_WIDTH = 1920;
const WEBP_QUALITY = 80;

/**
 * Converts an uploaded image (multipart field "image") to an optimized WebP with sharp,
 * then stores it in ImageKit under /srikode. Protected by admin authentication.
 */
export const convertAndUploadImage = async (req, res) => {
  try {
    if (!imagekit) {
      return res.status(500).json({
        success: false,
        message: "ImageKit service not configured on the server."
      });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: "No image file received." });
    }

    const { data: webpBuffer, info } = await sharp(req.file.buffer)
      .rotate() // respect EXIF orientation from phone photos
      .resize({ width: WEBP_MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY, effort: 6, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });

    const baseName = (req.file.originalname || "image")
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .slice(0, 80) || "image";

    const uploaded = await imagekit.upload({
      file: webpBuffer,
      fileName: `${baseName}.webp`,
      folder: "/srikode",
      useUniqueFileName: true
    });

    return res.status(200).json({
      success: true,
      url: uploaded.url,
      width: info.width,
      height: info.height,
      originalSize: req.file.size,
      size: info.size
    });
  } catch (error) {
    logger.error(`convertAndUploadImage error: ${error.message}`);
    return res.status(500).json({
      success: false,
      message: "Image conversion or upload failed."
    });
  }
};

// Output sizes for AI images: covers match the 1200x630 social-card ratio, in-article figures are 3:2.
const AI_IMAGE_SIZES = {
  cover: { width: 1200, height: 630 },
  inline: { width: 1200, height: 800 },
};

// Image models misspell words, so ask for icons and shapes instead of lettering, plus a polished finish.
// FLUX.2 renders at the requested size; the final resize only trims a few pixels to the exact target.
const NO_TEXT = "Absolutely no text, no words, no letters, no numbers, no labels, no captions, no logos, no watermarks; " +
  "represent every technology with simple abstract icons, shapes and glowing connectors instead of written names.";
const AI_PROMPT_SUFFIX = {
  cover: `. Wide cinematic 16:9 composition with the main subject centered and balanced negative space. ${NO_TEXT} ` +
    "Polished, high-detail, crisp edges, soft depth of field, professional editorial illustration quality.",
  inline: `. Clean 3:2 composition, clear visual hierarchy, easy to read at a glance. ${NO_TEXT} ` +
    "Polished, high-detail, crisp edges, professional technical illustration quality.",
};

/**
 * Shared AI image pipeline: Cloudflare Workers AI -> crop to cover/inline size -> WebP -> ImageKit.
 * Resolves to { url, width, height, size }. Throws an Error with `status` (HTTP code) and a readable message.
 */
export const createAiImage = async ({ prompt, kind = "cover", name }) => {
  const fail = (status, message) => Object.assign(new Error(message), { status });

  if (!prompt || typeof prompt !== "string" || !prompt.trim()) throw fail(400, "A non-empty image prompt is required.");
  if (!AI_IMAGE_SIZES[kind]) throw fail(400, 'kind must be "cover" or "inline".');
  if (!isImageGenConfigured()) {
    throw fail(503, "AI image generation is not configured on the server (missing Cloudflare credentials).");
  }
  if (!imagekit) throw fail(500, "ImageKit service not configured on the server.");

  try {
    const { width, height } = AI_IMAGE_SIZES[kind];
    const raw = await generateImageBuffer(prompt.trim().replace(/[.\s]+$/, "") + AI_PROMPT_SUFFIX[kind], { width, height });

    const { data: webpBuffer, info } = await sharp(raw)
      .resize({ width, height, fit: "cover", position: sharp.strategy.attention })
      .webp({ quality: WEBP_QUALITY, effort: 6, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });

    const baseName = String(name || `ai-${kind}`)
      .replace(/[^a-zA-Z0-9-_]+/g, "-")
      .slice(0, 80) || `ai-${kind}`;

    const uploaded = await imagekit.upload({
      file: webpBuffer,
      fileName: `${baseName}.webp`,
      folder: "/srikode/ai",
      useUniqueFileName: true
    });

    logger.info(`AI image generated: ${uploaded.url} (${kind}, ${info.size} bytes)`);
    return { url: uploaded.url, width: info.width, height: info.height, size: info.size };
  } catch (error) {
    logger.error(`createAiImage error: ${error.message}`);
    throw fail(/quota/i.test(error.message) ? 429 : 502, error.message || "AI image generation failed.");
  }
};

/**
 * Admin: generate an image from a prompt with Cloudflare Workers AI (free tier),
 * crop it to the cover/inline size, convert to WebP and store it in ImageKit.
 * Body: { prompt: string, name?: string, kind?: "cover" | "inline" }
 */
export const generateAndUploadImage = async (req, res) => {
  const { prompt, name, kind = "cover" } = req.body || {};
  try {
    const image = await createAiImage({ prompt, name, kind });
    return res.status(200).json({ success: true, ...image });
  } catch (error) {
    return res.status(error.status || 502).json({ success: false, message: error.message || "AI image generation failed." });
  }
};

/**
 * Admin: tells the UI whether AI image generation is available.
 */
export const getImageGenStatus = (req, res) => {
  return res.status(200).json({
    success: true,
    configured: isImageGenConfigured() && Boolean(imagekit),
    provider: "Cloudflare Workers AI",
  });
};
