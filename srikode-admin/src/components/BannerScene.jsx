/**
 * Background layers for the dashboard banner:
 *   <SkyScene part="day" weather="overcast" />  sun or moon, stars, clouds, rain, fog, snow
 *   <FestiveDecor decor="snow" />               the current festival's decoration
 * Everything is decorative (aria-hidden) and stops moving when reduced motion is on.
 */

// Same "random" numbers on every render, so nothing jumps around
const rnd = (i, salt = 1) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const range = (n) => Array.from({ length: n }, (_, i) => i);


function Stars({ count = 26 }) {
  return range(count).map((i) => (
    <span
      key={i}
      className="sk-star absolute rounded-full bg-white"
      style={{
        left: `${rnd(i) * 100}%`,
        top: `${rnd(i, 2) * 70}%`,
        width: rnd(i, 3) > 0.8 ? 3 : 2,
        height: rnd(i, 3) > 0.8 ? 3 : 2,
        animationDuration: `${2 + rnd(i, 4) * 3}s`,
        animationDelay: `${rnd(i, 5) * 3}s`,
      }}
    />
  ));
}

function Clouds({ count, grey }) {
  return range(count).map((i) => (
    <span
      key={i}
      className={`sk-cloud absolute rounded-full blur-xl ${grey ? "bg-slate-300/35" : "bg-white/30"}`}
      style={{
        left: `${(i / count) * 100 - 5 + rnd(i) * 10}%`,
        top: `${-10 + rnd(i, 2) * 45}%`,
        width: 140 + rnd(i, 3) * 160,
        height: 50 + rnd(i, 4) * 40,
        animationDuration: `${9 + rnd(i, 5) * 8}s`,
      }}
    />
  ));
}

function Rain({ count = 40 }) {
  return range(count).map((i) => (
    <span
      key={i}
      className="sk-raindrop absolute top-0 h-4 w-px bg-white/50"
      style={{ left: `${rnd(i) * 110}%`, animationDuration: `${0.6 + rnd(i, 2) * 0.5}s`, animationDelay: `${rnd(i, 3) * 2}s` }}
    />
  ));
}

function Snow({ count = 34 }) {
  return range(count).map((i) => {
    const size = 2 + rnd(i, 2) * 4;
    return (
      <span
        key={i}
        className="sk-snowflake absolute top-0 rounded-full bg-white"
        style={{
          left: `${rnd(i) * 100}%`,
          width: size,
          height: size,
          opacity: 0.5 + rnd(i, 3) * 0.5,
          "--dx": `${(rnd(i, 4) - 0.5) * 60}px`,
          animationDuration: `${6 + rnd(i, 5) * 6}s`,
          animationDelay: `-${rnd(i, 6) * 10}s`,
        }}
      />
    );
  });
}

export function SkyScene({ part, weather, hideOrb = false }) {
  const dim = { overcast: "bg-slate-900/25", rain: "bg-slate-900/35", storm: "bg-slate-950/45", fog: "bg-slate-200/10", snow: "bg-slate-900/20" }[weather];
  const showSun = !hideOrb && (part === "day" || part === "dawn" || part === "dusk") && !["overcast", "rain", "storm", "fog"].includes(weather);
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {part === "night" && <Stars />}
      {showSun && (
        <span
          className={`sk-sun absolute rounded-full bg-linear-to-br from-yellow-100 to-amber-300 ${
            part === "day" ? "right-[9%] top-6 h-14 w-14 opacity-80 sm:h-20 sm:w-20 sm:opacity-100" : "-bottom-10 right-[12%] h-28 w-28 from-amber-200 to-orange-400"
          }`}
        />
      )}
      {!hideOrb && part === "night" && weather !== "overcast" && weather !== "rain" && weather !== "storm" && (
        // Crescent moon: a pale disc with the sky's colour biting into it
        <span className="absolute right-[10%] top-6 h-16 w-16 rounded-full bg-transparent shadow-[inset_-14px_-6px_0_0_#fef9c3] drop-shadow-[0_0_18px_rgba(254,249,195,0.55)]" />
      )}
      {dim && <span className={`absolute inset-0 ${dim}`} />}
      {weather === "cloudy" && <Clouds count={3} />}
      {(weather === "overcast" || weather === "rain" || weather === "storm" || weather === "snow") && <Clouds count={6} grey />}
      {weather === "fog" &&
        range(3).map((i) => (
          <span key={i} className="sk-cloud absolute inset-x-[-10%] h-10 rounded-full bg-white/15 blur-lg" style={{ top: `${25 + i * 25}%`, animationDuration: `${12 + i * 4}s` }} />
        ))}
      {(weather === "rain" || weather === "storm") && <Rain />}
      {weather === "storm" && <span className="sk-lightning absolute inset-0 bg-white" />}
      {weather === "snow" && <Snow count={24} />}
    </div>
  );
}

const FIREWORK_COLOURS = ["#fde047", "#f472b6", "#60a5fa", "#34d399", "#fb923c", "#c084fc"];
const sparks = (colour, r = 38) =>
  range(14)
    .map((k) => {
      const a = (k / 14) * Math.PI * 2;
      return `${Math.round(Math.cos(a) * r)}px ${Math.round(Math.sin(a) * r)}px 0 1px ${colour}`;
    })
    .join(", ");

const KITE_COLOURS = ["#f43f5e", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"];
const HOLI_COLOURS = ["#ec4899", "#facc15", "#22c55e", "#3b82f6", "#f97316", "#a855f7"];

export function FestiveDecor({ decor }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {decor === "snow" && (
        <>
          <Snow />
          {/* a soft drift of snow along the bottom edge */}
          <span className="absolute -bottom-6 inset-x-0 h-12 rounded-[50%] bg-white/25 blur-md" />
        </>
      )}

      {decor === "fireworks" &&
        range(6).map((i) => (
          <span
            key={i}
            className="sk-burst absolute h-1 w-1 rounded-full"
            style={{
              left: `${10 + rnd(i) * 80}%`,
              top: `${12 + rnd(i, 2) * 45}%`,
              boxShadow: sparks(FIREWORK_COLOURS[i % FIREWORK_COLOURS.length], 30 + rnd(i, 3) * 20),
              animationDuration: `${2.4 + rnd(i, 4) * 1.4}s`,
              animationDelay: `${rnd(i, 5) * 3}s`,
            }}
          />
        ))}

      {decor === "kites" &&
        range(4).map((i) => (
          <span key={i} className="sk-kite absolute" style={{ left: `${45 + i * 13}%`, top: `${8 + rnd(i) * 40}%`, "--r": `${-12 + rnd(i, 2) * 24}deg`, animationDuration: `${4 + rnd(i, 3) * 3}s` }}>
            <span className="block h-7 w-7 rotate-45 rounded-sm shadow-lg" style={{ background: `linear-gradient(135deg, ${KITE_COLOURS[i]}, ${KITE_COLOURS[(i + 2) % 5]})` }} />
            <span className="absolute left-1/2 top-9 block h-16 w-px origin-top -rotate-12 bg-white/50" />
          </span>
        ))}

      {decor === "tricolour" && (
        <>
          {/* soft tricolour glow along the right edge */}
          <div className="absolute -right-16 top-0 flex h-full w-[40%] flex-col opacity-30 blur-2xl">
            <span className="flex-1 bg-orange-500" />
            <span className="flex-1 bg-white" />
            <span className="flex-1 bg-green-600" />
          </div>
          {/* a waving flag on its pole */}
          <div className="absolute right-6 top-4 hidden items-start sm:flex lg:right-10">
            <span className="mr-0.5 h-24 w-1 rounded-full bg-linear-to-b from-slate-100 to-slate-400 shadow" />
            <span className="sk-flag flex h-14 w-20 origin-left flex-col overflow-hidden rounded-r-sm shadow-lg ring-1 ring-black/10">
              <span className="flex-1 bg-orange-500" />
              <span className="flex flex-1 items-center justify-center bg-white">
                <span className="h-3.5 w-3.5 rounded-full border-[1.5px] border-blue-900" />
              </span>
              <span className="flex-1 bg-green-600" />
            </span>
          </div>
          {/* saffron, white and green petals */}
          {range(18).map((i) => (
            <span
              key={i}
              className="sk-snowflake absolute top-0 h-2.5 w-2 rounded-[60%_0]"
              style={{
                left: `${rnd(i) * 100}%`,
                background: ["#f97316", "#ffffff", "#16a34a"][i % 3],
                "--dx": `${(rnd(i, 2) - 0.5) * 80}px`,
                animationDuration: `${7 + rnd(i, 3) * 5}s`,
                animationDelay: `-${rnd(i, 4) * 10}s`,
              }}
            />
          ))}
        </>
      )}

      {decor === "colours" &&
        range(16).map((i) => (
          <span
            key={i}
            className="sk-star absolute rounded-full blur-md"
            style={{
              left: `${rnd(i) * 100}%`,
              top: `${rnd(i, 2) * 100}%`,
              width: 30 + rnd(i, 3) * 70,
              height: 30 + rnd(i, 3) * 70,
              background: HOLI_COLOURS[i % HOLI_COLOURS.length],
              opacity: 0.45,
              animationDuration: `${3 + rnd(i, 4) * 3}s`,
            }}
          />
        ))}

      {decor === "diyas" && (
        <>
          <Stars count={18} />
          <div className="absolute right-5 top-4 hidden gap-4 sm:flex lg:right-8">
            {range(5).map((i) => (
              <span key={i} className="relative flex flex-col items-center">
                <span className="sk-flame block h-4 w-2.5 rounded-[50%_50%_50%_50%/60%_60%_40%_40%] bg-linear-to-t from-orange-500 via-amber-300 to-yellow-100 shadow-[0_0_14px_4px_rgba(251,191,36,0.7)]" style={{ animationDelay: `${i * 0.2}s` }} />
                <span className="mt-0.5 block h-2.5 w-7 rounded-b-full bg-linear-to-b from-amber-600 to-orange-800" />
              </span>
            ))}
          </div>
        </>
      )}

      {decor === "embers" &&
        range(18).map((i) => (
          <span
            key={i}
            className="sk-ember absolute bottom-0 h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_8px_2px_rgba(251,146,60,0.8)]"
            style={{ left: `${55 + rnd(i) * 40}%`, animationDuration: `${2 + rnd(i, 2) * 2}s`, animationDelay: `${rnd(i, 3) * 3}s` }}
          />
        ))}

      {decor === "crescent" && (
        <>
          <Stars count={20} />
          <span className="absolute right-[8%] top-5 h-16 w-16 rounded-full shadow-[inset_-12px_-4px_0_0_#a7f3d0] drop-shadow-[0_0_16px_rgba(167,243,208,0.6)]" />
        </>
      )}

      {decor === "petals" &&
        range(20).map((i) => (
          <span
            key={i}
            className="sk-snowflake absolute top-0 h-2.5 w-2 rounded-[60%_0]"
            style={{
              left: `${rnd(i) * 100}%`,
              background: ["#fb923c", "#facc15", "#f43f5e", "#fde68a"][i % 4],
              "--dx": `${(rnd(i, 2) - 0.5) * 80}px`,
              animationDuration: `${7 + rnd(i, 3) * 5}s`,
              animationDelay: `-${rnd(i, 4) * 10}s`,
            }}
          />
        ))}
    </div>
  );
}
