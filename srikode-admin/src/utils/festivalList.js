/**
 * Festivals and big days with their dates (Indian festivals plus ones celebrated around the world).
 * KEEP THE TWO COPIES THE SAME: srikode-api/src/data/festivalList.js and srikode-admin/src/utils/festivalList.js
 *
 * - start/end: the days the greeting bar shows (India's date, YYYY-MM-DD).
 * - Festivals that follow the moon change date every year: add next year's rows once a year.
 * - Eid dates depend on the moon sighting, so their windows cover both likely days.
 * - When two overlap, the site shows the one that started most recently.
 * - decor and accent must be keys the site knows (see FESTIVE_DECOR / FESTIVE_ACCENTS in cmsController).
 */
const T = {
  christmas: { name: "Christmas", greeting: "Merry Christmas", message: "Wishing you a cosy Christmas and a calm, happy holiday season.", emoji: "🎄", decor: "snow", accent: "festive" },
  newyear: { name: "New Year", greeting: "Happy New Year", message: "New year, new projects. Here's to learning something great together.", emoji: "🎆", decor: "fireworks", accent: "gold" },
  lohri: { name: "Lohri", greeting: "Happy Lohri", message: "May the bonfire bring warmth, joy and plenty to your home.", emoji: "🔥", decor: "embers", accent: "fire" },
  sankranti: { name: "Makar Sankranti and Pongal", greeting: "Happy Sankranti and Pongal", message: "Sweet til-gud, high kites and a fresh harvest. Happy festival!", emoji: "🪁", decor: "kites", accent: "sky" },
  republic: { name: "Republic Day", greeting: "Happy Republic Day", message: "Proud of our Constitution and the people who shaped it. Jai Hind!", emoji: "flag", decor: "tricolour", accent: "tricolour" },
  lunar: { name: "Lunar New Year", greeting: "Happy Lunar New Year", message: "Wishing you luck, health and good fortune in the year ahead.", emoji: "🧧", decor: "fireworks", accent: "gold" },
  vasant: { name: "Vasant Panchami", greeting: "Happy Vasant Panchami", message: "May Maa Saraswati bless you with wisdom and a love of learning.", emoji: "🌼", decor: "petals", accent: "sky" },
  shivaratri: { name: "Maha Shivaratri", greeting: "Happy Maha Shivaratri", message: "Om Namah Shivaya. Wishing you peace and strength.", emoji: "🔱", decor: "diyas", accent: "blue" },
  womens: { name: "International Women's Day", greeting: "Happy Women's Day", message: "Celebrating every woman who builds, teaches, codes and leads.", emoji: "💐", decor: "petals", accent: "rose" },
  eidFitr: { name: "Eid al-Fitr", greeting: "Eid Mubarak", message: "Wishing you and your family a joyful Eid full of peace and blessings.", emoji: "🌙", decor: "crescent", accent: "emerald" },
  holi: { name: "Holi", greeting: "Happy Holi", message: "Play safe, play with colour, and have a wonderful Holi!", emoji: "🎨", decor: "colours", accent: "holi" },
  easter: { name: "Easter", greeting: "Happy Easter", message: "Wishing you hope, joy and a bright spring day.", emoji: "🐣", decor: "petals", accent: "peace" },
  ugadi: { name: "Ugadi and Gudi Padwa", greeting: "Happy Ugadi and Gudi Padwa", message: "A happy new year to everyone celebrating. May it bring fresh starts.", emoji: "🌿", decor: "petals", accent: "rose" },
  baisakhi: { name: "Baisakhi", greeting: "Happy Baisakhi", message: "Wishing you a joyful harvest and a year of good things.", emoji: "🌾", decor: "kites", accent: "gold" },
  ramNavami: { name: "Ram Navami", greeting: "Happy Ram Navami", message: "Jai Shri Ram. Wishing you peace and happiness.", emoji: "🏹", decor: "petals", accent: "rose" },
  mahavir: { name: "Mahavir Jayanti", greeting: "Happy Mahavir Jayanti", message: "May kindness and truth guide every step.", emoji: "🕊️", decor: "petals", accent: "peace" },
  eidAdha: { name: "Eid al-Adha", greeting: "Eid Mubarak", message: "Wishing you a blessed Eid al-Adha with family and friends.", emoji: "🌙", decor: "crescent", accent: "emerald" },
  buddha: { name: "Buddha Purnima", greeting: "Happy Buddha Purnima", message: "Wishing you calm, kindness and a clear mind.", emoji: "🪷", decor: "diyas", accent: "peace" },
  yoga: { name: "International Yoga Day", greeting: "Happy Yoga Day", message: "Take a break from the screen, stretch, breathe, then back to coding.", emoji: "🧘", decor: "none", accent: "peace" },
  independence: { name: "Independence Day", greeting: "Happy Independence Day", message: "Celebrating the freedom we enjoy and the people who won it. Jai Hind!", emoji: "flag", decor: "tricolour", accent: "tricolour" },
  rakhi: { name: "Raksha Bandhan", greeting: "Happy Raksha Bandhan", message: "To brothers, sisters and the bond that keeps us going.", emoji: "🧡", decor: "petals", accent: "rose" },
  janmashtami: { name: "Janmashtami", greeting: "Happy Janmashtami", message: "May Lord Krishna fill your life with joy and love.", emoji: "🦚", decor: "petals", accent: "peacock" },
  ganesh: { name: "Ganesh Chaturthi", greeting: "Ganpati Bappa Morya", message: "May Bappa remove every obstacle, in life and in your code.", emoji: "🌺", decor: "petals", accent: "rose" },
  onam: { name: "Onam", greeting: "Happy Onam", message: "Wishing you a colourful pookalam and a delicious sadya.", emoji: "🌼", decor: "petals", accent: "gold" },
  programmers: { name: "Programmers' Day", greeting: "Happy Programmers' Day", message: "Day 256 of the year. Here's to everyone who writes code!", emoji: "💻", decor: "none", accent: "blue" },
  engineers: { name: "Engineers' Day", greeting: "Happy Engineers' Day", message: "Celebrating the builders who turn ideas into real things.", emoji: "🛠️", decor: "none", accent: "blue" },
  navratri: { name: "Navratri and Durga Puja", greeting: "Happy Navratri", message: "Nine nights of music, dance and devotion. Wishing you joy.", emoji: "🪔", decor: "diyas", accent: "rose" },
  gandhi: { name: "Gandhi Jayanti", greeting: "Remembering Bapu on Gandhi Jayanti", message: "Be the change you wish to see in the world.", emoji: "🕊️", decor: "petals", accent: "peace" },
  dussehra: { name: "Dussehra", greeting: "Happy Dussehra", message: "May good always win. Happy Vijayadashami!", emoji: "🏹", decor: "fireworks", accent: "fire" },
  diwali: { name: "Diwali", greeting: "Happy Diwali", message: "From Dhanteras to Bhai Dooj, wishing you light, sweets and happiness.", emoji: "🪔", decor: "diyas", accent: "gold" },
  chhath: { name: "Chhath Puja", greeting: "Happy Chhath Puja", message: "Wishing you and your family the blessings of Chhathi Maiya.", emoji: "☀️", decor: "diyas", accent: "fire" },
  gurpurab: { name: "Guru Nanak Jayanti", greeting: "Happy Gurpurab", message: "May Guru Nanak Dev Ji's teachings bring peace to all.", emoji: "🙏", decor: "diyas", accent: "gold" },
  thanksgiving: { name: "Thanksgiving", greeting: "Happy Thanksgiving", message: "Thankful for every reader who learns with us.", emoji: "🍂", decor: "petals", accent: "fire" },
};

// [template, start, end, name override (optional), greeting override (optional)]
const ROWS = [
  ["christmas", "2026-12-18", "2026-12-26"],
  ["newyear", "2026-12-27", "2027-01-02", "New Year 2027", "Happy New Year 2027"],
  ["lohri", "2027-01-14", "2027-01-14"],
  ["sankranti", "2027-01-15", "2027-01-16"],
  ["republic", "2027-01-24", "2027-01-26"],
  ["lunar", "2027-02-06", "2027-02-07"],
  ["vasant", "2027-02-11", "2027-02-11"],
  ["shivaratri", "2027-03-06", "2027-03-06"],
  ["womens", "2027-03-08", "2027-03-08"],
  ["eidFitr", "2027-03-09", "2027-03-11"],
  ["holi", "2027-03-21", "2027-03-23"],
  ["easter", "2027-03-28", "2027-03-28"],
  ["ugadi", "2027-04-07", "2027-04-07"],
  ["baisakhi", "2027-04-14", "2027-04-14"],
  ["ramNavami", "2027-04-15", "2027-04-15"],
  ["mahavir", "2027-04-19", "2027-04-19"],
  ["eidAdha", "2027-05-16", "2027-05-17"],
  ["buddha", "2027-05-20", "2027-05-20"],
  ["yoga", "2027-06-21", "2027-06-21"],
  ["independence", "2027-08-13", "2027-08-15"],
  ["rakhi", "2027-08-16", "2027-08-17"],
  ["janmashtami", "2027-08-25", "2027-08-25"],
  ["ganesh", "2027-09-03", "2027-09-07"],
  ["onam", "2027-09-11", "2027-09-12"],
  ["programmers", "2027-09-13", "2027-09-13"],
  ["engineers", "2027-09-15", "2027-09-15"],
  ["navratri", "2027-09-30", "2027-10-08"],
  ["gandhi", "2027-10-02", "2027-10-02"],
  ["dussehra", "2027-10-09", "2027-10-09"],
  ["diwali", "2027-10-27", "2027-10-31"],
  ["chhath", "2027-11-03", "2027-11-04"], // worked out from Diwali: check the local calendar nearer the time
  ["gurpurab", "2027-11-14", "2027-11-14"],
  ["thanksgiving", "2027-11-25", "2027-11-25"],
  ["christmas", "2027-12-18", "2027-12-26"],
  ["newyear", "2027-12-27", "2028-01-02", "New Year 2028", "Happy New Year 2028"],
];

/** Every festival in the list, ready to save as greeting-bar events. */
export const FESTIVAL_LIST = ROWS.map(([key, startDate, endDate, name, greeting]) => ({
  ...T[key],
  ...(name ? { name } : {}),
  ...(greeting ? { greeting } : {}),
  startDate,
  endDate,
  active: true,
}));
