import crypto from "node:crypto";

/**
 * Entry point for Vercel and for local runs.
 *
 * The real app (main.js) is loaded on first use. If loading fails (a broken dependency,
 * a missing setting), requests get a plain 503 instead of Vercel's opaque
 * FUNCTION_INVOCATION_FAILED, and the owner can read the actual error by sending the
 * diagnostics key in an "x-diag-key" header. Only the key's SHA-256 is stored here.
 */
const DIAG_KEY_SHA256 = "5c32760c331672daf02cc623d52ff14d3db701aec95c83a59322fdbef6d90b77";

let loading = null;
const loadApp = () => (loading ||= import("./main.js").then((m) => m.default));

// Local runs start listening straight away (main.js calls app.listen when not on Vercel)
if (process.env.VERCEL !== "1") loadApp().catch((err) => console.error("API failed to start:", err));

const isOwner = (req) => {
  const key = String(req.headers["x-diag-key"] || "");
  if (!key) return false;
  const given = crypto.createHash("sha256").update(key).digest();
  return crypto.timingSafeEqual(given, Buffer.from(DIAG_KEY_SHA256, "hex"));
};

export default async function handler(req, res) {
  let app;
  try {
    app = await loadApp();
  } catch (err) {
    loading = null; // try again on the next request
    console.error("API failed to start:", err);
    res.statusCode = 503;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Retry-After", "60");
    res.end(isOwner(req) ? `API failed to start (Node ${process.version}):\n${err?.stack || err}` : "Service temporarily unavailable. Please try again in a minute.");
    return;
  }
  return app(req, res);
}
