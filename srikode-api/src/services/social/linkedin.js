import { captionFor, blogUrl, cardTitle, cardDescription, jpegUrl, fetchImageBytes } from "./captions.js";
import { PlatformError, readJson, isAuthStatus } from "./platformError.js";

// LinkedIn retires API versions after about a year; override with LINKEDIN_API_VERSION (YYYYMM) if posts fail
const VERSION = () => process.env.LINKEDIN_API_VERSION || "202609";

const headers = (token, extra = {}) => ({
  Authorization: `Bearer ${token}`,
  "LinkedIn-Version": VERSION(),
  "X-Restli-Protocol-Version": "2.0.0",
  ...extra
});

const fail = async (res, what) => {
  const data = await readJson(res);
  let msg = data.message || data.raw || `HTTP ${res.status}`;
  if (/version/i.test(msg)) msg += ` (set LINKEDIN_API_VERSION to a recent YYYYMM)`;
  if (isAuthStatus(res.status)) msg += " - reconnect LinkedIn with a new token";
  return new PlatformError(`LinkedIn ${what}: ${msg}`, { permanent: isAuthStatus(res.status), status: res.status });
};

const getJson = async (url, token) => {
  const res = await fetch(url, { headers: headers(token), signal: AbortSignal.timeout(20000) });
  return { res, data: res.ok ? await res.json() : null };
};

// Accepts "12345678", "urn:li:organization:12345678" or a page admin URL like linkedin.com/company/12345678/admin
const orgIdFrom = (input = "") => (String(input).match(/(\d{4,})/) || [])[1] || "";

const orgName = async (token, id) => {
  const { data } = await getJson(`https://api.linkedin.com/rest/organizations/${id}`, token).catch(() => ({}));
  return data?.localizedName || data?.name?.localized?.en_US || "";
};

/**
 * Company pages only - posts never go to a personal profile.
 * creds: { accessToken, organizationId? } where the token comes from an app approved for the
 * Community Management API, with scopes w_organization_social and r_organization_admin.
 */
export const testLinkedIn = async ({ accessToken, organizationId }) => {
  if (!accessToken) throw new PlatformError("LinkedIn needs an access token.", { permanent: true });
  const wanted = orgIdFrom(organizationId);
  const { res, data } = await getJson(
    "https://api.linkedin.com/rest/organizationAcls?q=roleAssignee&role=ADMINISTRATOR&state=APPROVED",
    accessToken
  );
  if (res.status === 401) throw await fail(res, "check");
  if (!res.ok) {
    if (res.status === 403 && !wanted) {
      throw new PlatformError(
        "This token can't post as a company page (it is a personal-profile token, or it lacks r_organization_admin). " +
          "Create it from your Community Management API app with w_organization_social + r_organization_admin, or also enter the page ID.",
        { permanent: true, status: 403 }
      );
    }
    if (!wanted) throw await fail(res, "check");
    // Can't list pages with this token: trust the page ID given; posting will show any permission problem
    const name = await orgName(accessToken, wanted);
    return { accountName: name || `Company page ${wanted}`, publicInfo: { organizationUrn: `urn:li:organization:${wanted}`, organizationName: name } };
  }
  const ids = (data?.elements || []).map((e) => orgIdFrom(e.organization || e.organizationTarget)).filter(Boolean);
  if (!ids.length) throw new PlatformError("This LinkedIn account isn't an admin of any company page.", { permanent: true, status: 403 });
  let id = wanted;
  if (id && !ids.includes(id)) throw new PlatformError(`You aren't an admin of page ${id}. Your pages: ${ids.join(", ")}`, { permanent: true, status: 403 });
  if (!id && ids.length > 1) {
    const names = await Promise.all(ids.map(async (x) => `${(await orgName(accessToken, x)) || "Page"} (${x})`));
    throw new PlatformError(`You manage several pages. Enter the page ID to use: ${names.join(", ")}`, { permanent: true, status: 400 });
  }
  id = id || ids[0];
  const name = await orgName(accessToken, id);
  return { accountName: name || `Company page ${id}`, publicInfo: { organizationUrn: `urn:li:organization:${id}`, organizationName: name } };
};

// LinkedIn's "little text" format treats these characters as markup unless escaped
const escapeLittle = (s) => s.replace(/[|{}@[\]()<>#\\*_~]/g, (c) => `\\${c}`);
const toCommentary = (text) =>
  text.split(/(#[\p{L}\p{N}_]+)/u).map((part) => (/^#[\p{L}\p{N}_]+$/u.test(part) ? `{hashtag|\\#|${part.slice(1)}}` : escapeLittle(part))).join("");

const uploadThumbnail = async (token, owner, coverImage) => {
  const init = await fetch("https://api.linkedin.com/rest/images?action=initializeUpload", {
    method: "POST",
    headers: headers(token, { "Content-Type": "application/json" }),
    body: JSON.stringify({ initializeUploadRequest: { owner } }),
    signal: AbortSignal.timeout(20000)
  });
  if (!init.ok) throw await fail(init, "image upload");
  const { value } = await init.json();
  const bytes = await fetchImageBytes(jpegUrl(coverImage), 5 * 1024 * 1024);
  const put = await fetch(value.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg" }, body: bytes, signal: AbortSignal.timeout(30000) });
  if (!put.ok) throw await fail(put, "image upload");
  return value.image;
};

export const postLinkedIn = async ({ accessToken }, blog, publicInfo = {}) => {
  // Always the company page; an old personal-profile connection is refused instead of posting as a person
  const author = publicInfo.organizationUrn;
  if (!author) throw new PlatformError("LinkedIn is connected to a personal profile. Reconnect it with your company page token.", { permanent: true, status: 403 });
  let thumbnail;
  if (blog.coverImage) {
    try { thumbnail = await uploadThumbnail(accessToken, author, blog.coverImage); } catch { thumbnail = undefined; }
  }
  const res = await fetch("https://api.linkedin.com/rest/posts", {
    method: "POST",
    headers: headers(accessToken, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      author,
      commentary: toCommentary(captionFor(blog, "linkedin")),
      visibility: "PUBLIC",
      distribution: { feedDistribution: "MAIN_FEED", targetEntities: [], thirdPartyDistributionChannels: [] },
      content: { article: { source: blogUrl(blog), title: cardTitle(blog), description: cardDescription(blog), ...(thumbnail ? { thumbnail } : {}) } },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false
    }),
    signal: AbortSignal.timeout(30000)
  });
  if (!res.ok) throw await fail(res, "post");
  const urn = res.headers.get("x-restli-id") || "";
  return { postId: urn, postUrl: urn ? `https://www.linkedin.com/feed/update/${urn}` : "" };
};
