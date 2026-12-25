/**
 * Festivals and big days, used to dress up the dashboard banner and the header clock.
 *
 * Fixed-date days repeat every year. Festivals that follow the moon move each year, so their
 * dates live in MOVING below: add the next year's dates there once a year (check the
 * official Government of India holiday list). A festival with no date for the current year
 * simply doesn't show.
 *
 * decor: which animation the banner plays (see components/FestiveDecor.jsx).
 */

const FIXED = [
  // [month (1-12), day, id, daysBefore, daysAfter]
  [12, 25, "christmas", 7, 1],
  [1, 13, "lohri", 0, 0],
  [1, 14, "sankranti", 0, 1],
  [1, 26, "republic", 2, 0],
  [8, 15, "independence", 2, 0],
  [10, 2, "gandhi", 0, 0],
];

// Lunar-calendar festivals: id -> { year: "MM-DD" }
const MOVING = {
  holi: { 2027: "03-22" },
  eidFitr: { 2027: "03-10" }, // Eid dates depend on the moon sighting; adjust by a day if needed
  eidAdha: { 2027: "05-17" },
  rakhi: { 2027: "08-17" },
  janmashtami: { 2027: "08-25" },
  ganesh: { 2027: "09-04" },
  dussehra: { 2027: "10-09" },
  diwali: { 2027: "10-29" },
};
const MOVING_WINDOW = {
  holi: [2, 1],
  eidFitr: [1, 1],
  eidAdha: [1, 1],
  rakhi: [1, 0],
  janmashtami: [0, 0],
  ganesh: [1, 3],
  dussehra: [9, 0], // the nine nights of Navratri lead up to it
  diwali: [3, 2],
};

export const FESTIVALS = {
  christmas: { name: "Christmas", greeting: "Merry Christmas", emoji: "🎄", decor: "snow", accent: "from-rose-500 to-emerald-500" },
  newyear: { name: "New Year", greeting: "Happy New Year", emoji: "🎆", decor: "fireworks", accent: "from-amber-400 to-fuchsia-500" },
  lohri: { name: "Lohri", greeting: "Happy Lohri", emoji: "🔥", decor: "embers", accent: "from-orange-500 to-amber-400" },
  sankranti: { name: "Makar Sankranti & Pongal", greeting: "Happy Sankranti", emoji: "🪁", decor: "kites", accent: "from-amber-400 to-sky-400" },
  republic: { name: "Republic Day", greeting: "Happy Republic Day", emoji: "flag", decor: "tricolour", accent: "from-orange-500 via-white to-green-600" },
  independence: { name: "Independence Day", greeting: "Happy Independence Day", emoji: "flag", decor: "tricolour", accent: "from-orange-500 via-white to-green-600" },
  gandhi: { name: "Gandhi Jayanti", greeting: "Remembering Bapu on Gandhi Jayanti", emoji: "🕊️", decor: "petals", accent: "from-slate-200 to-amber-200" },
  holi: { name: "Holi", greeting: "Happy Holi", emoji: "🎨", decor: "colours", accent: "from-pink-500 via-yellow-400 to-emerald-400" },
  eidFitr: { name: "Eid al-Fitr", greeting: "Eid Mubarak", emoji: "🌙", decor: "crescent", accent: "from-emerald-500 to-teal-400" },
  eidAdha: { name: "Eid al-Adha", greeting: "Eid Mubarak", emoji: "🌙", decor: "crescent", accent: "from-emerald-500 to-teal-400" },
  rakhi: { name: "Raksha Bandhan", greeting: "Happy Raksha Bandhan", emoji: "🧡", decor: "petals", accent: "from-orange-400 to-rose-500" },
  janmashtami: { name: "Janmashtami", greeting: "Happy Janmashtami", emoji: "🦚", decor: "petals", accent: "from-sky-500 to-amber-400" },
  ganesh: { name: "Ganesh Chaturthi", greeting: "Ganpati Bappa Morya", emoji: "🌺", decor: "petals", accent: "from-orange-500 to-rose-500" },
  navratri: { name: "Navratri", greeting: "Happy Navratri", emoji: "🪔", decor: "diyas", accent: "from-rose-500 to-amber-400" },
  dussehra: { name: "Dussehra", greeting: "Happy Dussehra", emoji: "🏹", decor: "fireworks", accent: "from-orange-500 to-amber-400" },
  diwali: { name: "Diwali", greeting: "Happy Diwali", emoji: "🪔", decor: "diyas", accent: "from-amber-400 to-orange-500" },
};

const DAY = 86400000;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** The festival happening around this date, or null. */
export function getFestival(now = new Date()) {
  const today = startOfDay(now);
  const y = today.getFullYear();
  const within = (date, before, after) => today >= new Date(date - before * DAY) && today <= new Date(+date + after * DAY);

  // New Year: from Dec 27 to Jan 2, greeting the year that is starting
  const m = today.getMonth() + 1;
  const d = today.getDate();
  if ((m === 12 && d >= 27) || (m === 1 && d <= 2)) {
    const year = m === 12 ? y + 1 : y;
    return { id: "newyear", ...FESTIVALS.newyear, greeting: `Happy New Year ${year}`, name: `New Year ${year}` };
  }

  for (const [mm, dd, id, before, after] of FIXED) {
    if (within(new Date(y, mm - 1, dd), before, after)) return { id, ...FESTIVALS[id] };
  }

  for (const [id, years] of Object.entries(MOVING)) {
    const md = years[y];
    if (!md) continue;
    const [mm, dd] = md.split("-").map(Number);
    const date = new Date(y, mm - 1, dd);
    const [before, after] = MOVING_WINDOW[id];
    if (!within(date, before, after)) continue;
    // Before Dussehra itself it is still Navratri
    if (id === "dussehra" && today < date) return { id: "navratri", ...FESTIVALS.navratri };
    return { id, ...FESTIVALS[id] };
  }
  return null;
}

/** Turn the festive decorations off/on (kept in this browser). */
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
