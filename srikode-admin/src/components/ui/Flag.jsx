import { Globe } from "lucide-react";

/**
 * A country flag as a small picture. Flag emoji show as plain letters on Windows, so this uses
 * flagcdn.com images (only the two-letter country code is sent). Unknown or "Global / Direct" shows a globe.
 */
export default function Flag({ code, size = 20, className = "" }) {
  const cc = String(code || "").trim().toLowerCase();
  const h = Math.round((size * 3) / 4);
  if (!/^[a-z]{2}$/.test(cc) || cc === "xx" || cc === "zz") {
    return <Globe className={`shrink-0 text-blue-500 ${className}`} style={{ width: size, height: size }} aria-hidden="true" />;
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${cc}.png`}
      srcSet={`https://flagcdn.com/w80/${cc}.png 2x`}
      width={size}
      height={h}
      alt=""
      loading="lazy"
      className={`inline-block shrink-0 rounded-[3px] object-cover shadow-[0_0_0_1px_rgba(15,23,42,0.12)] ${className}`}
      style={{ width: size, height: h }}
    />
  );
}
