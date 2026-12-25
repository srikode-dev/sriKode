/**
 * The festival greeting bar. The festivals and their dates are managed in the admin
 * (Site Settings → Festivals) and come with the site settings; this file picks the one live today.
 */

/** Colour strips, by the key saved in the admin (same keys: srikode-admin/src/utils/festivals.js). */
const ACCENTS = {
  festive: "from-rose-500 to-emerald-500",
  gold: "from-amber-400 to-fuchsia-500",
  fire: "from-orange-500 to-amber-400",
  sky: "from-amber-400 to-sky-400",
  tricolour: "from-orange-500 via-white to-green-600",
  peace: "from-slate-200 to-amber-200",
  holi: "from-pink-500 via-yellow-400 to-emerald-400",
  emerald: "from-emerald-500 to-teal-400",
  rose: "from-orange-400 to-rose-500",
  peacock: "from-sky-500 to-amber-400",
  blue: "from-blue-600 to-indigo-500",
};

/** Today's date in India as "YYYY-MM-DD" (the server may run in another time zone). */
export function todayInIndia() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/** The festival to show today: switched on, today within its dates; the most recently started wins. */
export function activeEvent(events = [], today = todayInIndia()) {
  const live = events
    .filter((e) => e?.active !== false && e.startDate <= today && today <= e.endDate)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  const e = live[0];
  if (!e) return null;
  return {
    id: `${e.name}-${e.startDate}`.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
    name: e.name,
    greeting: e.greeting,
    message: e.message || "",
    emoji: e.emoji || "🎉",
    decor: e.decor || "none",
    accent: ACCENTS[e.accent] || ACCENTS.blue,
  };
}
