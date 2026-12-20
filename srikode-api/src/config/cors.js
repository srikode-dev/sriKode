import { CLIENT_URLS } from "./envConfig.js";

const allowedOrigins = CLIENT_URLS.map((o) => o.trim()).filter(Boolean);

// Our own Vercel deployments (production and previews of the sri-kode projects).
// Any other *.vercel.app site belongs to someone else and must not be trusted.
const OWN_VERCEL = /^https:\/\/sri-kode[a-z0-9-]*\.vercel\.app$/;

const corsOptions = {
  origin: (origin, callback) => {
    // No Origin header: curl/Postman, server-to-server calls, or opening the API in the address bar
    if (!origin) return callback(null, true);

    if (allowedOrigins.includes(origin) || OWN_VERCEL.test(origin)) return callback(null, true);

    // Unknown website: answer without CORS headers so the browser blocks it.
    // (Throwing here turned every such request into a 500 with a stack trace in the logs.)
    return callback(null, false);
  },

  credentials: true,
};

export default corsOptions;
