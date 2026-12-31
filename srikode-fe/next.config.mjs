import path from "path";
import { fileURLToPath } from "url";
import { getAppVersion } from "./appVersion.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Version from the git history, worked out on every build (shown in the footer)
const app = await getAppVersion();

// Content Security Policy: which outside sites the pages may load things from.
// unsafe-inline is required by Next.js for hydration, unsafe-eval for dev mode.
const API_ORIGIN = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_API_URL || "https://sri-kode.vercel.app").origin;
  } catch {
    return "https://sri-kode.vercel.app";
  }
})();
const GOOGLE_ADS = [
  "https://pagead2.googlesyndication.com",
  "https://*.googlesyndication.com",
  "https://*.adtrafficquality.google",
  "https://*.doubleclick.net",
  "https://www.googletagservices.com",
  "https://fundingchoicesmessages.google.com",
  "https://*.gstatic.com", // Google consent message (EEA/UK) assets
  "https://www.google.com",
  "https://adservice.google.com",
  "https://*.googleadservices.com",
];
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-eval' 'unsafe-inline' ${GOOGLE_ADS.join(" ")}`,
  "style-src 'self' 'unsafe-inline'",
  // Ads serve images from many hosts, so any https image is allowed
  "img-src 'self' blob: data: https:",
  "font-src 'self' data:",
  // The local API address is only allowed while developing, never on the live site
  `connect-src 'self' ${process.env.NODE_ENV !== "production" ? "http://localhost:5000 " : ""}https://sri-kode.vercel.app ${API_ORIGIN} ${GOOGLE_ADS.join(" ")} https://*.google.com`,
  // Post videos (YouTube) and ad frames
  `frame-src https://www.youtube.com https://www.youtube-nocookie.com ${GOOGLE_ADS.join(" ")} https://www.google.com https://tpc.googlesyndication.com`,
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Local checks can build into a separate folder (NEXT_DIST_DIR=.next-check) so they never
  // disturb a running `next dev`, which shares .next. Vercel leaves it unset.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  env: {
    NEXT_PUBLIC_APP_VERSION: app.version,
    NEXT_PUBLIC_APP_DATE: app.date,
  },
  transpilePackages: ["react-icons"],
  turbopack: {
    root: __dirname,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "ik.imagekit.io",
      },
      {
        protocol: "https",
        hostname: "i.ytimg.com",
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'origin-when-cross-origin',
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=31536000; includeSubDomains; preload',
          },
          {
            key: 'Content-Security-Policy',
            value: CSP,
          },
        ],
      },
    ];
  },
};

export default nextConfig;