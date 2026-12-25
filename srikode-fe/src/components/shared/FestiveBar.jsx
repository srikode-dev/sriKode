"use client";

import { useState } from "react";
import { PartyPopper, X } from "lucide-react";
import FestivalMark from "./FestivalMark";
import { celebrate } from "@/lib/celebrate";

// Same random-looking spread on server and browser (no Math.random, so no hydration mismatch)
const rnd = (i, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const range = (n) => Array.from({ length: n }, (_, i) => i);

// Particle colours for light and dark mode: [light, dark]
const PARTICLES = {
  snow: [["#93c5fd", "#ffffff"], ["#a5b4fc", "#e0f2fe"], ["#bae6fd", "#ffffff"]],
  tricolour: [["#f97316", "#f97316"], ["#94a3b8", "#ffffff"], ["#16a34a", "#16a34a"]],
  petals: [["#fb923c", "#fb923c"], ["#facc15", "#facc15"], ["#f43f5e", "#f43f5e"], ["#f59e0b", "#fde68a"]],
};
const STAR = ["#f59e0b", "#fef3c7"];
const BURSTS = ["#f59e0b", "#ec4899", "#3b82f6", "#10b981", "#f97316"];
const HOLI = ["#ec4899", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#f97316"];

// Values are rounded so the server and the browser write exactly the same styles
// (their maths can differ in the last decimals, which React reports as a mismatch).
const r2 = (v) => v.toFixed(2);

const sparks = (colour, r = 14) =>
  range(10)
    .map((k) => {
      const a = (k / 10) * Math.PI * 2;
      return `${(Math.cos(a) * r).toFixed(1)}px ${(Math.sin(a) * r).toFixed(1)}px 0 1px ${colour}`;
    })
    .join(", ");

// A dot coloured for the current theme (see .fest-dot in globals.css)
const dot = ([light, dark]) => ({ "--cl": light, "--cd": dark });

function Decor({ decor }) {
  const falling = PARTICLES[decor];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {falling &&
        range(26).map((i) => (
          <span
            key={i}
            className={`fest-dot sk-fall absolute -top-2 ${decor === "snow" ? "h-1.5 w-1.5 rounded-full" : "h-2 w-1.5 rounded-[60%_0]"}`}
            style={{
              ...dot(falling[i % falling.length]),
              left: `${r2(rnd(i) * 100)}%`,
              opacity: decor === "snow" ? r2(0.5 + rnd(i, 6) * 0.5) : "0.9",
              "--dx": `${r2((rnd(i, 2) - 0.5) * 40)}px`,
              animationDuration: `${r2(3 + rnd(i, 3) * 3)}s`,
              animationDelay: `-${r2(rnd(i, 4) * 6)}s`,
            }}
          />
        ))}

      {decor === "fireworks" &&
        range(7).map((i) => (
          <span
            key={i}
            className="sk-burst absolute h-0.5 w-0.5 rounded-full"
            style={{
              left: `${r2(4 + rnd(i) * 92)}%`,
              top: `${r2(25 + rnd(i, 2) * 50)}%`,
              boxShadow: sparks(BURSTS[i % BURSTS.length], 9 + Math.round(rnd(i, 3) * 6)),
              animationDuration: `${r2(2.2 + rnd(i, 4) * 1.5)}s`,
              animationDelay: `${r2(rnd(i, 5) * 3)}s`,
            }}
          />
        ))}

      {(decor === "diyas" || decor === "crescent") &&
        range(12).map((i) => (
          <span
            key={i}
            className="fest-dot sk-twinkle absolute h-0.5 w-0.5 rounded-full"
            style={{
              ...dot(STAR),
              left: `${r2(rnd(i) * 100)}%`,
              top: `${r2(15 + rnd(i, 2) * 70)}%`,
              animationDuration: `${r2(2 + rnd(i, 3) * 2)}s`,
              animationDelay: `${r2(rnd(i, 4) * 2)}s`,
            }}
          />
        ))}

      {decor === "diyas" &&
        [0, 1].map((side) => (
          <div key={side} className={`absolute bottom-1 hidden gap-2.5 sm:flex ${side ? "right-12" : "left-4"}`}>
            {range(3).map((i) => (
              <span key={i} className="flex flex-col items-center">
                <span
                  className="sk-flicker block h-2.5 w-1.5 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] bg-linear-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_8px_2px_rgba(251,191,36,0.7)]"
                  style={{ animationDelay: `${r2(i * 0.25)}s` }}
                />
                <span className="block h-1.5 w-4 rounded-b-full bg-linear-to-b from-amber-600 to-orange-800" />
              </span>
            ))}
          </div>
        ))}

      {decor === "crescent" && (
        <span className="absolute right-14 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full shadow-[inset_-4px_-1px_0_0_#10b981] dark:shadow-[inset_-4px_-1px_0_0_#a7f3d0]" />
      )}

      {decor === "kites" &&
        range(4).map((i) => (
          <span
            key={i}
            className="sk-kite absolute top-1.5"
            style={{ left: `${8 + i * 26}%`, "--r": `${r2(-12 + rnd(i, 2) * 24)}deg`, animationDuration: `${r2(3 + rnd(i, 3) * 2)}s` }}
          >
            <span className="block h-3 w-3 rotate-45 rounded-[2px]" style={{ backgroundImage: `linear-gradient(135deg, ${HOLI[i]}, ${HOLI[(i + 2) % 6]})` }} />
          </span>
        ))}

      {decor === "colours" &&
        range(10).map((i) => {
          const size = Math.round(30 + rnd(i, 3) * 40);
          return (
            <span
              key={i}
              className="sk-twinkle absolute rounded-full opacity-35 blur-md dark:opacity-50"
              style={{
                left: `${r2(rnd(i) * 100)}%`,
                top: `${r2(rnd(i, 2) * 100 - 30)}%`,
                width: size,
                height: size,
                backgroundColor: HOLI[i % HOLI.length],
                animationDuration: `${r2(3 + rnd(i, 4) * 3)}s`,
              }}
            />
          );
        })}

      {decor === "embers" &&
        range(14).map((i) => (
          <span
            key={i}
            className="sk-ember absolute -bottom-1 h-1 w-1 rounded-full bg-amber-400 shadow-[0_0_6px_2px_rgba(251,146,60,0.8)] dark:bg-amber-300"
            style={{ left: `${r2(rnd(i) * 100)}%`, animationDuration: `${r2(1.6 + rnd(i, 2) * 1.6)}s`, animationDelay: `${r2(rnd(i, 3) * 3)}s` }}
          />
        ))}
    </div>
  );
}

/**
 * Slim greeting bar under the header on festival days. Festivals and their dates are set in the
 * admin; the one live on India's date is picked on the server. Closing it hides it while the reader
 * moves around the site; a full page reload shows it again. "Celebrate" rains the festival's emoji.
 */
export default function FestiveBar({ festival }) {
  // Kept only in memory: the layout stays mounted between pages, so it stays closed until a full reload
  const [closed, setClosed] = useState(false);

  if (!festival || closed) return null;

  return (
    <div
      className="relative overflow-hidden border-b border-sk-border bg-linear-to-r from-sky-50 via-indigo-50 to-rose-50 text-slate-800 dark:border-white/5 dark:from-slate-950 dark:via-indigo-950 dark:to-slate-950 dark:text-white"
      role="region"
      aria-label={festival.name}
    >
      <Decor decor={festival.decor} />
      <div className={`absolute inset-x-0 bottom-0 h-px bg-linear-to-r opacity-70 ${festival.accent}`} />
      {/* Same width and side padding as the header, so it lines up with the logo and buttons */}
      <div className="relative mx-auto flex h-9 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">
        <p className="flex min-w-0 flex-1 items-center justify-center gap-2 text-xs sm:justify-start sm:text-[13px]">
          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-linear-to-br text-sm shadow-sm ${festival.accent}`}>
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/90 dark:bg-slate-900/80">
              <FestivalMark festival={festival} />
            </span>
          </span>
          <span className="truncate">
            <span className="font-bold">{festival.greeting}!</span>
            {festival.message && <span className="hidden text-slate-600 sm:inline dark:text-white/75"> {festival.message}</span>}
          </span>
        </p>
        <button
          type="button"
          onClick={() => celebrate(festival)}
          aria-label="Celebrate"
          title="Celebrate"
          className="flex h-6 shrink-0 items-center gap-1.5 rounded-full border border-black/10 bg-white/70 px-2 text-[11px] font-bold text-slate-700 shadow-sm transition hover:-translate-y-px hover:bg-white active:scale-95 sm:px-2.5 dark:border-white/15 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
        >
          <PartyPopper size={13} className="text-amber-500 dark:text-amber-300" />
          <span className="hidden sm:inline">Celebrate</span>
        </button>
        <button
          type="button"
          onClick={() => setClosed(true)}
          aria-label="Close the greeting"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-slate-500 transition hover:bg-black/5 hover:text-slate-900 dark:text-white/60 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
