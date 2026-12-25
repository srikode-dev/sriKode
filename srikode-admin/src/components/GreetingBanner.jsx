import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sun, Moon, Cloud, CloudSun, CloudMoon, CloudRain, CloudFog, CloudSnow, CloudLightning, MapPin, Sparkles, EyeOff } from "lucide-react";
import { SkyScene, FestiveDecor } from "./BannerScene.jsx";
import FestivalMark from "./FestivalMark.jsx";
import { SKY, partOfDay, greetingFor, describeWeather, cachedWeather, loadWeather, locationPermission } from "../utils/sky.js";
import { festiveOff, setFestiveOff } from "../utils/festivals.js";
import useFestival from "../utils/useFestival.js";

const WEATHER_ICON = { clear: [Sun, Moon], cloudy: [CloudSun, CloudMoon], overcast: [Cloud, Cloud], fog: [CloudFog, CloudFog], rain: [CloudRain, CloudRain], snow: [CloudSnow, CloudSnow], storm: [CloudLightning, CloudLightning] };

/**
 * Dashboard greeting: the sky changes with the time of day and the local weather, and big
 * days (Christmas, New Year, Diwali, Holi, Republic Day…) add their own decorations.
 */
export default function GreetingBanner({ firstName, summary, loading, actions }) {
  const [now, setNow] = useState(() => new Date());
  const [weather, setWeather] = useState(cachedWeather);
  const [permission, setPermission] = useState("unknown");
  const [hideFestive, setHideFestive] = useState(festiveOff);

  // Re-check the time every minute so the sky follows the day
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);

  // Weather: load straight away if location is already allowed, otherwise offer a button
  useEffect(() => {
    let alive = true;
    locationPermission().then((p) => {
      if (!alive) return;
      setPermission(p);
      if (p === "granted" && !cachedWeather()) loadWeather().then((w) => alive && setWeather(w)).catch(() => {});
    });
    return () => {
      alive = false;
    };
  }, []);

  const askWeather = () =>
    loadWeather()
      .then((w) => {
        setWeather(w);
        setPermission("granted");
      })
      .catch(() => setPermission("denied"));

  const part = partOfDay(now);
  const w = weather ? describeWeather(weather.code) : null;
  const festival = useFestival(now);
  const showFestive = festival && !hideFestive;
  const night = part === "night";
  const [DayIcon, NightIcon] = WEATHER_ICON[w?.kind || "clear"];
  const WIcon = night ? NightIcon : DayIcon;

  const toggleFestive = () => {
    setFestiveOff(!hideFestive);
    setHideFestive(!hideFestive);
  };

  return (
    <div
      className={`relative isolate overflow-hidden rounded-3xl bg-linear-to-br ${SKY[part]} p-5 text-white shadow-[0_18px_40px_-18px_rgba(79,70,229,0.7)] sm:p-7`}
    >
      {/* festivals that decorate the top-right corner take the sun/moon's place */}
      <SkyScene part={part} weather={w?.kind} hideOrb={!!showFestive && ["tricolour", "diyas", "crescent"].includes(festival.decor)} />
      {showFestive && <FestiveDecor decor={festival.decor} />}
      <span
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{ backgroundImage: "radial-gradient(white 1px, transparent 1px)", backgroundSize: "18px 18px" }}
      />

      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          {/* Date, weather and the festival */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-inset ring-white/20 backdrop-blur">
              {night ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
              {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}
            </span>
            {w ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-inset ring-white/20 backdrop-blur" title="Weather where you are">
                <WIcon className="h-3.5 w-3.5" />
                {weather.temp}° · {w.label}
              </span>
            ) : permission === "prompt" || permission === "unknown" ? (
              <button
                type="button"
                onClick={askWeather}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 ring-1 ring-inset ring-white/20 transition hover:bg-white/20 cursor-pointer"
                title="Uses your location once to fetch the weather"
              >
                <MapPin className="h-3.5 w-3.5" /> Show my weather
              </button>
            ) : null}
            {festival && (
              <button
                type="button"
                onClick={toggleFestive}
                title={showFestive ? "Hide the decorations" : "Show the decorations"}
                className="group inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 ring-1 ring-inset ring-white/25 backdrop-blur transition hover:bg-white/25 cursor-pointer"
              >
                <span className={`h-2 w-2 rounded-full bg-linear-to-r ${festival.accent}`} />
                <FestivalMark festival={festival} /> {festival.name}
                {showFestive ? <EyeOff className="h-3 w-3 opacity-0 transition group-hover:opacity-80" /> : <Sparkles className="h-3 w-3 opacity-80" />}
              </button>
            )}
          </div>

          <h2 className="mt-3 text-2xl font-black tracking-tight drop-shadow-sm sm:text-3xl">
            {showFestive ? (
              <>
                {festival.greeting}, {firstName} <FestivalMark festival={festival} className="inline-block" />
              </>
            ) : (
              <>
                {greetingFor(now)}, {firstName}
              </>
            )}
          </h2>
          {loading ? (
            <div className="mt-3 h-4 w-72 max-w-full animate-pulse rounded bg-white/20" />
          ) : (
            <p className="mt-1.5 text-sm text-white/85">
              {showFestive && <span className="font-semibold text-white">{greetingFor(now)}. </span>}
              {summary.map((b, i) => (
                <span key={b}>
                  {i > 0 && <span className="mx-2 text-white/40">·</span>}
                  {b}
                </span>
              ))}
            </p>
          )}
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap lg:justify-end">
          {actions.map((a) => {
            const Icon = a.icon;
            const cls = `group flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-bold transition active:scale-[0.98] ${
              a.primary
                ? "bg-white text-indigo-700 shadow-lg shadow-indigo-900/20 hover:bg-blue-50"
                : "bg-white/10 text-white ring-1 ring-inset ring-white/20 backdrop-blur hover:bg-white/20"
            }`;
            return a.href ? (
              <a key={a.label} href={a.href} target="_blank" rel="noopener noreferrer" className={cls}>
                <Icon className="h-4 w-4" /> {a.label}
              </a>
            ) : (
              <Link key={a.label} to={a.to} className={cls}>
                <Icon className="h-4 w-4 transition group-hover:-rotate-6" /> {a.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
