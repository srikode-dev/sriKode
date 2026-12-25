import { useId } from "react";

/** A thin trend line with a soft fill underneath. values: numbers, oldest first. */
export default function Sparkline({ values = [], color = "#3b82f6", height = 32, className = "" }) {
  const id = useId();
  if (values.length < 2) return <div style={{ height }} className={className} />;
  const w = 100;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, height - 3 - (v / max) * (height - 6)]);
  // Smooth curve through the points
  const line = pts.reduce((d, [x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    const cx = (px + x) / 2;
    return `${d} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, "");
  const [lx, ly] = pts[pts.length - 1];
  return (
    <div className={`relative w-full ${className}`} style={{ height }} aria-hidden="true">
    <svg viewBox={`0 0 ${w} ${height}`} preserveAspectRatio="none" className="h-full w-full overflow-visible">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line} L${w},${height} L0,${height} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
      {/* end dot drawn in HTML so it stays round when the line stretches */}
      <span
        className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white"
        style={{ left: `${(lx / w) * 100}%`, top: `${(ly / height) * 100}%`, background: color, boxShadow: `0 0 8px ${color}` }}
      />
    </div>
  );
}
