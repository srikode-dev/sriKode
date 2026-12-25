import { useEffect, useState } from "react";
import { getFestival } from "../utils/festivals.js";
import FestivalMark from "./FestivalMark.jsx";

/** Live date and time for the top bar, with today's festival if there is one. */
export default function HeaderClock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    // Tick on the second (lined up with the clock so it never lags)
    let interval;
    const first = setTimeout(() => {
      setNow(new Date());
      interval = setInterval(() => setNow(new Date()), 1000);
    }, 1000 - (Date.now() % 1000) + 20);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, []);

  const festival = getFestival(now);
  const time = now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit", second: "2-digit" });
  const date = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

  return (
    <div
      className="hidden md:flex h-9 items-center gap-2.5 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3"
      title={festival ? `${festival.name} · connected to the server` : "Connected to the server"}
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
      </span>
      <span className="text-xs font-semibold text-slate-500">{date}</span>
      <span className="h-3.5 w-px bg-slate-200" />
      <span className="text-xs font-bold tabular-nums text-slate-800">{time}</span>
      {festival && <FestivalMark festival={festival} className="text-sm" />}
    </div>
  );
}
