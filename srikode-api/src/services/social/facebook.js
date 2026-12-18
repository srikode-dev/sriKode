import { captionFor, blogUrl } from "./captions.js";
import { PlatformError, readJson } from "./platformError.js";

const GRAPH = () => `https://graph.facebook.com/${process.env.FACEBOOK_GRAPH_VERSION || "v23.0"}`;

const graph = async (path, { method = "GET", params = {} } = {}) => {
  const qs = new URLSearchParams(params);
  const res = await fetch(method === "GET" ? `${GRAPH()}${path}?${qs}` : `${GRAPH()}${path}`, {
    method,
    ...(method === "GET" ? {} : { body: qs }),
    signal: AbortSignal.timeout(20000)
  });
  const data = await readJson(res);
  if (!res.ok || data.error) {
    const e = data.error || {};
    // 190 = bad/expired token, 10/200 = missing permission
    throw new PlatformError(`Facebook: ${e.message || `HTTP ${res.status}`}`, { permanent: [190, 10, 200, 100].includes(e.code), status: res.status });
  }
  return data;
};

/** creds: { pageId, pageToken }  pageToken must be a PAGE access token, not a user token */
export const testFacebook = async ({ pageId, pageToken }) => {
  if (!pageId || !pageToken) throw new PlatformError("Facebook needs the Page ID and a Page access token.", { permanent: true });
  const page = await graph(`/${encodeURIComponent(pageId)}`, { params: { fields: "name,link", access_token: pageToken } });
  return { accountName: page.name, publicInfo: { pageId: String(pageId), pageName: page.name, pageLink: page.link || "" } };
};

export const postFacebook = async ({ pageId, pageToken }, blog) => {
  const out = await graph(`/${encodeURIComponent(pageId)}/feed`, {
    method: "POST",
    params: { message: captionFor(blog, "facebook"), link: blogUrl(blog), access_token: pageToken }
  });
  return { postId: out.id, postUrl: `https://www.facebook.com/${out.id}` };
};
