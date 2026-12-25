/**
 * Festivals and big days. The list itself is managed in the admin (Site Settings → Festivals)
 * and saved with the site settings; this file has the choices for the form, the "usual festivals"
 * starter list, and the rule for which one is live today.
 *
 * The starter list with dates is in festivalList.js (add next year's rows once a year). They are only
 * suggestions: everything can be edited in the admin.
 */
import { FESTIVAL_LIST } from "./festivalList.js";

/** Colour strips (the same keys exist on the website: srikode-fe/src/lib/festivals.js). */
export const ACCENTS = {
  festive: { label: "Red & green", className: "from-rose-500 to-emerald-500" },
  gold: { label: "Gold & pink", className: "from-amber-400 to-fuchsia-500" },
  fire: { label: "Fire", className: "from-orange-500 to-amber-400" },
  sky: { label: "Sunny sky", className: "from-amber-400 to-sky-400" },
  tricolour: { label: "Tricolour", className: "from-orange-500 via-white to-green-600" },
  peace: { label: "Soft white", className: "from-slate-200 to-amber-200" },
  holi: { label: "Holi colours", className: "from-pink-500 via-yellow-400 to-emerald-400" },
  emerald: { label: "Emerald", className: "from-emerald-500 to-teal-400" },
  rose: { label: "Saffron & rose", className: "from-orange-400 to-rose-500" },
  peacock: { label: "Peacock", className: "from-sky-500 to-amber-400" },
  blue: { label: "SriKode blue", className: "from-blue-600 to-indigo-500" },
};

/** Animations (same keys on the website). */
export const DECORS = {
  none: "None",
  snow: "Falling snow",
  fireworks: "Fireworks",
  diyas: "Diyas & stars",
  kites: "Kites",
  colours: "Colour splashes",
  tricolour: "Tricolour petals",
  petals: "Flower petals",
  crescent: "Crescent moon",
  embers: "Bonfire embers",
};

const pad = (n) => String(n).padStart(2, "0");

/** A date as "YYYY-MM-DD" in this browser's time zone. */
export const dayString = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The usual festivals over the next 12 months (still running or upcoming), as editable events. */
export function usualFestivals(from = new Date()) {
  const today = dayString(from);
  const horizon = dayString(new Date(from.getTime() + 366 * 86400000));
  return FESTIVAL_LIST.filter((e) => e.endDate >= today && e.startDate <= horizon)
    .map((e) => ({ ...e }))
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
}

/** "live", "upcoming", "ended" or "off" for an event on a given day. */
export function eventStatus(e, today = dayString()) {
  if (!e.active) return "off";
  if (e.endDate < today) return "ended";
  if (e.startDate > today) return "upcoming";
  return "live";
}

/** The event to show today: switched on, today within its dates; the most recently started wins. */
export function activeEvent(events = [], today = dayString()) {
  const live = events.filter((e) => eventStatus(e, today) === "live").sort((a, b) => b.startDate.localeCompare(a.startDate));
  const e = live[0];
  return e ? { ...e, id: e._id || `${e.name}-${e.startDate}`, accent: (ACCENTS[e.accent] || ACCENTS.blue).className } : null;
}

/** Turn the decorations on the dashboard banner off/on (kept in this browser). */
const KEY = "srikode_admin_festive_off";
export const festiveOff = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
export const setFestiveOff = (off) => {
  try {
    localStorage.setItem(KEY, off ? "1" : "0");
  } catch {
    // private mode: the choice just isn't remembered
  }
};
