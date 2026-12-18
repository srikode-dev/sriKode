import axiosInstance from "../api/axiosInstance.js";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (err) {
    throw new Error(err.response?.data?.message || fallback, { cause: err });
  }
};

export const PLATFORM_META = {
  linkedin: { label: "LinkedIn Page", color: "bg-[#0a66c2]", text: "text-[#0a66c2]" },
  facebook: { label: "Facebook Page", color: "bg-[#1877f2]", text: "text-[#1877f2]" },
  telegram: { label: "Telegram", color: "bg-[#229ed9]", text: "text-[#229ed9]" },
  bluesky: { label: "Bluesky", color: "bg-[#0085ff]", text: "text-[#0085ff]" }
};

export const socialApi = {
  accounts: () => call(() => axiosInstance.get("/social/accounts"), "Couldn't load social accounts").then((d) => d.accounts),
  connect: (platform, credentials) =>
    call(() => axiosInstance.put(`/social/accounts/${platform}`, { credentials }), "Couldn't connect").then((d) => d.accounts),
  test: (platform) => call(() => axiosInstance.post(`/social/accounts/${platform}/test`), "Connection test failed").then((d) => d.accounts),
  toggle: (platform, enabled) =>
    call(() => axiosInstance.patch(`/social/accounts/${platform}`, { enabled }), "Couldn't update").then((d) => d.accounts),
  disconnect: (platform) => call(() => axiosInstance.delete(`/social/accounts/${platform}`), "Couldn't disconnect").then((d) => d.accounts),
  posts: (params = {}) => call(() => axiosInstance.get("/social/posts", { params }), "Couldn't load the share log"),
  retry: (id) => call(() => axiosInstance.post(`/social/posts/${id}/retry`), "Retry failed").then((d) => d.post),
  remove: (id) => call(() => axiosInstance.delete(`/social/posts/${id}`), "Couldn't remove"),
  share: (blogId, platforms) => call(() => axiosInstance.post(`/social/share/${blogId}`, { platforms }), "Sharing failed"),
  preview: (blog) => call(() => axiosInstance.post("/social/preview", blog), "Couldn't build previews").then((d) => d.captions),
  processQueue: () => call(() => axiosInstance.post("/social/process"), "Processing failed").then((d) => d.summary)
};
