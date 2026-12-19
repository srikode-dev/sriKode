/**
 * App version, worked out at build time from the git history, so every deployment
 * (from Claude, from a manual push, anything) gets a new number automatically.
 *
 *   version = <BASE>.<number of commits up to the deployed commit>   e.g. "1.0.84"
 *
 * Bump BASE by hand for a big release (e.g. "1.1" or "2.0"); the last part keeps counting.
 * Vercel clones only the last few commits, so there the count comes from the public GitHub API.
 * (The same file lives in srikode-admin/ and srikode-fe/; keep them identical.)
 */
import { execSync } from "node:child_process";

const BASE = "1.0";
const REPO = "srikode-dev/sriKode";

const git = (cmd) => {
  try {
    return execSync(`git ${cmd}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
};

const fromGitHub = async (sha) => {
  try {
    const headers = { Accept: "application/vnd.github+json", "User-Agent": "srikode-build" };
    if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    const res = await fetch(`https://api.github.com/repos/${REPO}/commits?sha=${sha}&per_page=1`, {
      headers,
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return null;
    const [latest] = await res.json();
    // per_page=1, so the number of the last page is the number of commits
    const last = (res.headers.get("link") || "").match(/[?&]page=(\d+)>; rel="last"/);
    return { count: last ? Number(last[1]) : 1, date: latest?.commit?.committer?.date };
  } catch {
    return null;
  }
};

let cached;
export const getAppVersion = async () => {
  if (cached) return cached;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA || git("rev-parse HEAD");
  let count = null;
  let date = git(`show -s --format=%cI ${sha || "HEAD"}`);

  if (git("rev-parse --is-shallow-repository") === "false") {
    count = Number(git(`rev-list --count ${sha || "HEAD"}`)) || null;
  }
  if (!count && sha) {
    const gh = await fromGitHub(sha);
    if (gh) {
      count = gh.count;
      date = gh.date || date;
    }
  }

  cached = {
    version: count ? `${BASE}.${count}` : `${BASE}.0`,
    sha: sha ? sha.slice(0, 7) : "",
    date: date || new Date().toISOString(),
    url: sha ? `https://github.com/${REPO}/commits/${sha}` : `https://github.com/${REPO}/commits`
  };
  return cached;
};
