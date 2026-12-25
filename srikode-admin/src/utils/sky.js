/**
 * Time of day and local weather for the dashboard banner.
 * Weather comes from Open-Meteo (free, no key). It only runs after the browser shares its
 * location, which is rounded to about 1 km and remembered here, with the weather, for 30 minutes.
 */

/** dawn 5-8, day 8-17, dusk 17-19:30, night otherwise */
export const partOfDay = (d = new Date()) => {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 19.5) return "dusk";
  return "night";
};

export const greetingFor = (d = new Date()) => {
  const h = d.getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 23 ? "Good evening" : "Working late";
};

// WMO weather codes -> what the banner shows
export const describeWeather = (code) => {
  if (code === 0) return { kind: "clear", label: "Clear sky" };
  if (code === 1) return { kind: "clear", label: "Mostly clear" };
  if (code === 2) return { kind: "cloudy", label: "Partly cloudy" };
  if (code === 3) return { kind: "overcast", label: "Overcast" };
  if (code === 45 || code === 48) return { kind: "fog", label: "Foggy" };
  if (code >= 51 && code <= 57) return { kind: "rain", label: "Drizzle" };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { kind: "rain", label: code >= 80 ? "Showers" : "Rain" };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { kind: "snow", label: "Snow" };
  if (code >= 95) return { kind: "storm", label: "Thunderstorm" };
  return { kind: "cloudy", label: "Cloudy" };
};

const KEY = "srikode_admin_weather";
const TTL = 30 * 60 * 1000;

export const cachedWeather = () => {
  try {
    const w = JSON.parse(localStorage.getItem(KEY));
    return w && Date.now() - w.at < TTL ? w : null;
  } catch {
    return null;
  }
};

const position = () =>
  new Promise((resolve, reject) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { maximumAge: 3600000, timeout: 10000 })
      : reject(new Error("no geolocation"))
  );

/** Ask for the location (the browser may prompt), then fetch the current weather. */
export async function loadWeather() {
  const c = await position();
  const lat = c.latitude.toFixed(2);
  const lon = c.longitude.toFixed(2);
  const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,is_day&timezone=auto`);
  if (!r.ok) throw new Error("weather unavailable");
  const cur = (await r.json()).current;
  const w = { at: Date.now(), temp: Math.round(cur.temperature_2m), code: cur.weather_code, isDay: !!cur.is_day };
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    // not remembered in private mode
  }
  return w;
}

/** "granted" | "prompt" | "denied" | "unknown" */
export async function locationPermission() {
  try {
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return "unknown";
  }
}

/** Banner background for each part of the day (stays in the blue-indigo family). */
export const SKY = {
  dawn: "from-indigo-700 via-fuchsia-600 to-amber-400",
  day: "from-sky-500 via-blue-600 to-indigo-600",
  dusk: "from-indigo-800 via-purple-600 to-orange-400",
  night: "from-slate-950 via-indigo-950 to-indigo-800",
};
