import { getCmsConfig } from "@/lib/api";
import { SITE_URL } from "@/lib/site";

const SITE = SITE_URL;

// Bots that copy pages to train AI models (they send no readers back)
const AI_TRAINING = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot", "Google-Extended", "Applebot-Extended", "Bytespider",
  "meta-externalagent", "FacebookBot", "Amazonbot", "cohere-ai", "cohere-training-data-crawler", "Diffbot",
  "AI2Bot", "PanguBot", "Timpibot", "ImagesiftBot", "omgili", "Omgilibot"
];
// AI search engines and assistants that fetch a page to answer someone (they can send readers)
const AI_SEARCH = [
  "OAI-SearchBot", "ChatGPT-User", "PerplexityBot", "Perplexity-User", "Claude-SearchBot", "Claude-User",
  "DuckAssistBot", "MistralAI-User"
];

/**
 * robots.txt. Search engines (Googlebot, Bingbot...) and Google's AdSense crawler (Mediapartners-Google)
 * are always allowed. AI bots follow the choice made on the admin's Readers & Bots page.
 * (robots.txt is a request that well-behaved bots follow, not a lock.)
 */
export default async function robots() {
  const crawlers = (await getCmsConfig())?.crawlers || {};
  const blocked = [
    ...(crawlers.aiTraining === "block" ? AI_TRAINING : []),
    ...(crawlers.aiSearch === "block" ? AI_SEARCH : [])
  ];
  const rules = [
    { userAgent: "*", allow: "/", disallow: "/admin" },
    { userAgent: "Mediapartners-Google", allow: "/" }
  ];
  if (blocked.length) rules.push({ userAgent: blocked, disallow: "/" });
  return { rules, sitemap: `${SITE}/sitemap.xml` };
}
