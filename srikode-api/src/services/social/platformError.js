// `permanent` errors (bad token, missing permission) are not retried automatically.
export class PlatformError extends Error {
  constructor(message, { permanent = false, status = 0 } = {}) {
    super(message);
    this.permanent = permanent;
    this.status = status;
  }
}

export const readJson = async (res) => {
  const text = await res.text();
  try { return text ? JSON.parse(text) : {}; } catch { return { raw: text.slice(0, 300) }; }
};

export const isAuthStatus = (status) => status === 401 || status === 403;
