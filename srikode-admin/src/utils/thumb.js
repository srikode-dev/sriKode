/** A small version of a cover image for lists (ImageKit resizes on the fly; other hosts are used as-is). */
export const thumbUrl = (url, width = 160) => {
  if (!url) return "";
  if (!url.includes("ik.imagekit.io")) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}tr=w-${width},q-70`;
};
