import {
  CLOUDFLARE_ACCOUNT_ID,
  CLOUDFLARE_API_TOKEN,
  CLOUDFLARE_IMAGE_MODEL,
  CLOUDFLARE_IMAGE_STEPS,
} from "../config/envConfig.js";

// Cloudflare Workers AI text-to-image (free tier: 10,000 neurons/day).
// Default model: FLUX.2 [klein] 9B, which renders at the requested size (native 16:9, no cropping)
// with far better detail than FLUX.1 schnell, at roughly 7-10 images per free day.
// FLUX.2 models take multipart/form-data; older models (flux-1-schnell) take JSON and return squares.
const MAX_PROMPT_LENGTH = 2048;
const REQUEST_TIMEOUT_MS = 60 * 1000;

export const isImageGenConfigured = () => Boolean(CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_API_TOKEN);

const usesMultipart = (model) => /flux-2/i.test(model);

// FLUX works in 16px steps: round the requested size to the nearest multiple of 16
const to16 = (n) => Math.max(256, Math.round(n / 16) * 16);

const callCloudflare = async (prompt, { width, height }) => {
  const url = `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/ai/run/${CLOUDFLARE_IMAGE_MODEL}`;
  const text = prompt.slice(0, MAX_PROMPT_LENGTH);

  let body;
  const headers = { Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` };
  if (usesMultipart(CLOUDFLARE_IMAGE_MODEL)) {
    body = new FormData();
    body.append("prompt", text);
    if (width && height) {
      body.append("width", String(to16(width)));
      body.append("height", String(to16(height)));
    }
  } else {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify({ prompt: text, steps: CLOUDFLARE_IMAGE_STEPS });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { method: "POST", headers, body, signal: controller.signal });
    const data = await response.json().catch(() => null);
    return { response, data };
  } catch (error) {
    if (error.name === "AbortError") throw new Error("Image generation timed out after 60 seconds.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

/**
 * Generates an image from a text prompt and returns it as a Buffer.
 * `size` is the target output size; FLUX.2 renders at that size, older models return a square.
 * Throws an Error with a readable message on failure (quota, auth, safety filter, timeout).
 */
export const generateImageBuffer = async (prompt, size = {}) => {
  if (!isImageGenConfigured()) {
    throw new Error("AI image generation is not configured (set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN).");
  }

  // The safety filter sometimes flags harmless technical prompts at random; one retry usually passes
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { response, data } = await callCloudflare(prompt, size);
    if (response.ok && data?.success && data?.result?.image) {
      return Buffer.from(data.result.image, "base64");
    }

    const apiMessage = data?.errors?.map((e) => e.message).join("; ") || "";
    const flagged = data?.errors?.some((e) => e.code === 3030) || /flagged/i.test(apiMessage);
    if (flagged && attempt === 1) continue;

    const quota = data?.errors?.some((e) => e.code === 4006);
    if (quota || response.status === 429 || /neurons|quota|daily free allocation/i.test(apiMessage)) {
      throw new Error("Daily free image quota reached on Cloudflare. It resets at 00:00 UTC (5:30 AM IST).");
    }
    if (response.status === 401 || response.status === 403) {
      throw new Error("Cloudflare rejected the API token. Check it has Workers AI Read and Edit permissions.");
    }
    if (flagged) {
      throw new Error("Cloudflare's safety filter flagged this prompt twice. Retry later, or reword the prompt in the editor.");
    }
    throw new Error(apiMessage.replace(/^(AiError:\s*)+/, "") || `Cloudflare image generation failed (HTTP ${response.status}).`);
  }
  throw new Error("Image generation failed.");
};
