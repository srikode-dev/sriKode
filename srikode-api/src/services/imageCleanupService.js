import Blog from "../models/Blog.js";
import Video from "../models/Video.js";
import SiteConfig from "../models/SiteConfig.js";
import logger from "../config/logger.js";
import { IMAGEKIT_URL_ENDPOINT } from "../config/envConfig.js";
import { getImageKitClient } from "../controllers/imagekitController.js";

// Only files this app uploads (folders /srikode and /srikode/ai) are ever deleted.
const OWN_FOLDER = "/srikode/";
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Turns a stored ImageKit URL into its file path, e.g. "/srikode/ai/x_abc.webp".
 * Returns null for anything that is not one of our ImageKit files (external links, placeholders...).
 */
// ImageKit serves files as https://ik.imagekit.io/<url-id>/<path>; the upload API can return a different
// <url-id> than IMAGEKIT_URL_ENDPOINT, so both forms are accepted. Deletion is still double-checked
// against ImageKit's own URL for the file (see sameFileUrl).
const baseUrl = (url) => url.trim().split(/[?#]/)[0].split("/").filter((p) => !p.startsWith("tr:")).join("/");

export const imageKitPathFromUrl = (url) => {
  if (!url || typeof url !== "string") return null;
  const clean = baseUrl(url);
  const endpoint = (IMAGEKIT_URL_ENDPOINT || "").replace(/\/+$/, "");
  let rest = null;
  if (endpoint && clean.startsWith(endpoint + "/")) rest = clean.slice(endpoint.length);
  else {
    const m = clean.match(/^https:\/\/ik\.imagekit\.io\/[^/]+(\/.+)$/);
    if (m) rest = m[1];
  }
  if (!rest) return null;
  const parts = rest.split("/").filter(Boolean);
  const filePath = "/" + parts.map(decodeURIComponent).join("/");
  return filePath.startsWith(OWN_FOLDER) && parts.length >= 2 ? filePath : null;
};

/** Every image URL a blog shows: the cover plus each image block. */
export const blogImageUrls = (blog) => {
  if (!blog) return [];
  const urls = [blog.coverImage, ...(blog.content || []).filter((b) => b?.type === "image").map((b) => b.src)];
  return urls.filter(Boolean);
};

// Is this file still shown anywhere on the site (any blog, video thumbnail or site setting)?
const isStillUsed = async (filePath, siteConfigText) => {
  const pattern = new RegExp(escapeRegex(filePath) + "(\\?|#|$)");
  const [inBlog, inVideo] = await Promise.all([
    Blog.exists({ $or: [{ coverImage: pattern }, { "content.src": pattern }] }),
    Video.exists({ thumbnail: pattern })
  ]);
  return Boolean(inBlog || inVideo || siteConfigText.includes(filePath));
};

const findFileId = async (imagekit, filePath, storedUrls) => {
  const slash = filePath.lastIndexOf("/");
  const folder = filePath.slice(0, slash) || "/";
  const name = filePath.slice(slash + 1);
  const files = await imagekit.listFiles({ path: folder, searchQuery: `name = "${name.replace(/"/g, '\\"')}"`, limit: 10 });
  const file = (files || []).find((f) => f.filePath === filePath);
  if (!file) return null;
  // Only delete when the blog really pointed at THIS file (same URL), not a look-alike path elsewhere
  return storedUrls.some((u) => baseUrl(u) === baseUrl(file.url)) ? file.fileId : "mismatch";
};

/**
 * Deletes from ImageKit the given image URLs that nothing on the site uses any more.
 * Call it AFTER the blog change is saved. Never throws: a cleanup problem must not fail the
 * delete/save the admin asked for, so problems are logged and reported in the result.
 */
export const deleteUnusedImages = async (urls, { reason = "" } = {}) => {
  const result = { deleted: 0, kept: 0, failed: 0 };
  const imagekit = getImageKitClient();
  const urlsByPath = new Map();
  for (const url of urls || []) {
    const p = imageKitPathFromUrl(url);
    if (p) urlsByPath.set(p, [...(urlsByPath.get(p) || []), url]);
  }
  const paths = [...urlsByPath.keys()];
  if (!imagekit || !paths.length) return result;

  try {
    const siteConfigText = JSON.stringify(await SiteConfig.find().lean());
    const fileIds = [];
    const queue = [...paths];
    // A few lookups at a time keeps bulk deletes quick without hammering the ImageKit API
    const worker = async () => {
      while (queue.length) {
        const filePath = queue.shift();
        try {
          if (await isStillUsed(filePath, siteConfigText)) {
            result.kept += 1;
            continue;
          }
          const id = await findFileId(imagekit, filePath, urlsByPath.get(filePath));
          if (id === "mismatch") {
            result.kept += 1;
            logger.warn(`Image cleanup skipped ${filePath}: its ImageKit URL does not match the blog's URL`);
          } else if (id) fileIds.push(id);
          // A file that is already gone counts as cleaned up
          else result.deleted += 1;
        } catch (err) {
          result.failed += 1;
          logger.warn(`Image cleanup lookup failed for ${filePath}: ${err.message}`);
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(5, paths.length) }, worker));

    for (let i = 0; i < fileIds.length; i += 100) {
      const batch = fileIds.slice(i, i + 100);
      try {
        await imagekit.bulkDeleteFiles(batch);
        result.deleted += batch.length;
      } catch (err) {
        result.failed += batch.length;
        logger.warn(`ImageKit bulk delete failed: ${err.message}`);
      }
    }
    if (result.deleted || result.failed) {
      logger.info(`Image cleanup${reason ? ` (${reason})` : ""}: ${result.deleted} deleted, ${result.kept} still in use, ${result.failed} failed`);
    }
  } catch (err) {
    logger.warn(`Image cleanup failed${reason ? ` (${reason})` : ""}: ${err.message}`);
  }
  return result;
};
