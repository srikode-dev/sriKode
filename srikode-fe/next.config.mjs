import path from "path";
import { fileURLToPath } from "url";
import { getAppVersion } from "./appVersion.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Version from the git history, worked out on every build (shown in the footer)
const app = await getAppVersion();

/** @type {import('next').NextConfig} */
const nextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: app.version,
    NEXT_PUBLIC_APP_SHA: app.sha,
    NEXT_PUBLIC_APP_DATE: app.date,
    NEXT_PUBLIC_APP_COMMITS_URL: app.url,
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
            // Note: unsafe-inline is required by Next.js for hydration, unsafe-eval for dev mode.
            // TODO: Update connect-src with your production API URL before deployment!
            value: "default-src 'self'; script-src 'self' 'unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data: https://picsum.photos https://ik.imagekit.io https://i.ytimg.com; font-src 'self' data:; connect-src 'self' http://localhost:5000 https://sri-kode.vercel.app;",
          },
        ],
      },
    ];
  },
};

export default nextConfig;