import axiosInstance from "../api/axiosInstance.js";

const call = async (fn, fallback) => {
  try {
    return (await fn()).data;
  } catch (err) {
    throw new Error(err.response?.data?.message || fallback, { cause: err });
  }
};

const base = "/newsletter/admin";

export const emailApi = {
  overview: () => call(() => axiosInstance.get(`${base}/email/overview`), "Couldn't load the email overview"),
  saveSettings: (settings) => call(() => axiosInstance.put(`${base}/email/settings`, settings), "Couldn't save email settings"),
  jobs: () => call(() => axiosInstance.get(`${base}/email/jobs`), "Couldn't load the outbox").then((d) => d.jobs),
  announce: (fields) => call(() => axiosInstance.post(`${base}/email/announcement`, fields), "Couldn't send the announcement"),
  roundupPreview: (params) => call(() => axiosInstance.get(`${base}/email/roundup/preview`, { params }), "Couldn't build the preview"),
  roundupSend: (body) => call(() => axiosInstance.post(`${base}/email/roundup`, body), "Couldn't send the digest"),
  process: () => call(() => axiosInstance.post(`${base}/email/process`), "The outbox run failed"),
  retry: (id) => call(() => axiosInstance.post(`${base}/email/jobs/${id}/retry`), "Couldn't retry"),
  cancel: (id) => call(() => axiosInstance.post(`${base}/email/jobs/${id}/cancel`), "Couldn't cancel"),
  updateSubscriber: (id, changes) =>
    call(() => axiosInstance.patch(`${base}/subscribers/${id}`, changes), "Couldn't update the subscriber").then((d) => d.subscriber)
};

export const POST_MODES = [
  { id: "instant", label: "Every post", hint: "One email per post, as soon as it goes live." },
  { id: "digest", label: "Daily digest", hint: "One email a day at 10:05 AM listing everything new. Uses half the emails if you post twice a day." },
  { id: "off", label: "Off", hint: "No new-post emails. Announcements still work." }
];
