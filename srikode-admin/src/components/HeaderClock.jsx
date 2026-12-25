import { useEffect, useState } from "react";
import { getFestival } from "../utils/festivals.js";
import FestivalMark from "./FestivalMark.jsx";

/** Live date and time for the top bar, with today's festival if there is one. */
export default function HeaderClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Tick on the minute so the time never lags
    let interval;
    const first = setTimeout(() => {
      setNow(new Date());
      interval = setInterval(() => setNow(new Date()), 60000);
    }, 60000 - (Date.now() % 60000) + 50);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);

  const festival = getFestival(now);
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const date = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

  return (
    <div
      className="hidden md:flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5"
      title={festival ? `${festival.name} · connected to the server` : "Connected to the server"}
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-bold tabular-nums text-slate-800">{time}</p>
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          {date}
          {festival && <FestivalMark festival={festival} className="ml-1 normal-case" />}
        </p>
      </div>
    </div>
  );
}
