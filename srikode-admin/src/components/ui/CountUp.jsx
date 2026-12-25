import { useEffect, useState } from "react";

const reduced = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** A number that rolls up from 0 the first time it appears (instant when reduced motion is on). */
export default function CountUp({ value, duration = 900, format = (n) => n.toLocaleString() }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(0);
  const [finished, setFinished] = useState(reduced);

  useEffect(() => {
    if (finished || !target) return;
    let raf;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      setShown(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setFinished(true);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, finished]);

  return <span className="tabular-nums">{format(finished ? target : shown)}</span>;
}
