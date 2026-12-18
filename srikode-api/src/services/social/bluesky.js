import { captionFor, blogUrl, cardTitle, cardDescription, jpegUrl, fetchImageBytes } from "./captions.js";
import { PlatformError, readJson, isAuthStatus } from "./platformError.js";

const DEFAULT_SERVICE = "https://bsky.social";

const xrpc = async (service, method, { token, body, raw, contentType } = {}) => {
  const res = await fetch(`${service}/xrpc/${method}`, {
    method: "POST",
    headers: { "Content-Type": contentType || "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: raw || JSON.stringify(body || {}),
    signal: AbortSignal.timeout(20000)
  });
  const data = await readJson(res);
  if (!res.ok) {
    throw new PlatformError(`Bluesky: ${data.message || data.error || `HTTP ${res.status}`}`, { permanent: isAuthStatus(res.status) || data.error === "AuthenticationRequired", status: res.status });
  }
  return data;
};

const session = ({ identifier, appPassword, service }) =>
  xrpc((service || DEFAULT_SERVICE).replace(/\/+$/, ""), "com.atproto.server.createSession", { body: { identifier: identifier.replace(/^@/, ""), password: appPassword } });

/** creds: { identifier (handle or email), appPassword, service? } */
export const testBluesky = async (creds) => {
  if (!creds.identifier || !creds.appPassword) throw new PlatformError("Bluesky needs your handle and an app password.", { permanent: true });
  const s = await session(creds);
  return { accountName: `@${s.handle}`, publicInfo: { handle: s.handle, service: creds.service || DEFAULT_SERVICE } };
};

// Hashtags in the text need "facets" (byte ranges) to become clickable
const tagFacets = (text) => {
  const facets = [];
  for (const m of text.matchAll(/(^|\s)#([\p{L}\p{N}_]+)/gu)) {
    const start = m.index + m[1].length;
    const byteStart = Buffer.byteLength(text.slice(0, start));
    facets.push({
      index: { byteStart, byteEnd: byteStart + Buffer.byteLength(`#${m[2]}`) },
      features: [{ $type: "app.bsky.richtext.facet#tag", tag: m[2] }]
    });
  }
  return facets;
};

export const postBluesky = async (creds, blog) => {
  const service = (creds.service || DEFAULT_SERVICE).replace(/\/+$/, "");
  const s = await session(creds);
  const text = captionFor(blog, "bluesky");

  let thumb;
  if (blog.coverImage) {
    try {
      const bytes = await fetchImageBytes(jpegUrl(blog.coverImage, 1000), 950 * 1024);
      thumb = (await xrpc(service, "com.atproto.repo.uploadBlob", { token: s.accessJwt, raw: bytes, contentType: "image/jpeg" })).blob;
    } catch {
      thumb = undefined; // the post still goes out, just without the card picture
    }
  }

  const record = {
    $type: "app.bsky.feed.post",
    text,
    createdAt: new Date().toISOString(),
    langs: ["en"],
    facets: tagFacets(text),
    embed: { $type: "app.bsky.embed.external", external: { uri: blogUrl(blog), title: cardTitle(blog), description: cardDescription(blog), ...(thumb ? { thumb } : {}) } }
  };
  const out = await xrpc(service, "com.atproto.repo.createRecord", { token: s.accessJwt, body: { repo: s.did, collection: "app.bsky.feed.post", record } });
  const rkey = out.uri.split("/").pop();
  return { postId: out.uri, postUrl: `https://bsky.app/profile/${s.handle}/post/${rkey}` };
};
