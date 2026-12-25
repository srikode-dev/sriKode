import { Link } from "react-router-dom";

/**
 * Friendly message for an empty list: an icon in a soft blue circle, a short line and an optional button.
 * action: { label, to } for a link or { label, onClick } for a button.
 */
export default function EmptyState({ icon: Icon, title, text, action, tone = "blue", compact = false, className = "" }) {
  const tones = {
    blue: "from-blue-50 to-indigo-50 text-blue-600 ring-blue-100",
    green: "from-emerald-50 to-teal-50 text-emerald-600 ring-emerald-100",
  };
  const btn =
    "mt-4 inline-flex items-center gap-1.5 rounded-xl bg-linear-to-r from-blue-600 to-indigo-500 px-4 py-2 text-xs font-bold text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)] hover:brightness-110 transition cursor-pointer";
  return (
    <div className={`sk-up flex flex-col items-center justify-center text-center ${compact ? "py-8" : "py-14"} px-6 ${className}`}>
      {Icon && (
        <span className={`flex items-center justify-center rounded-full bg-linear-to-br ring-8 ${tones[tone] || tones.blue} ${compact ? "h-11 w-11" : "h-14 w-14"}`}>
          <Icon className={compact ? "h-5 w-5" : "h-6 w-6"} />
        </span>
      )}
      <p className={`font-bold text-slate-700 ${compact ? "mt-3 text-sm" : "mt-5 text-base"}`}>{title}</p>
      {text && <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-400">{text}</p>}
      {action &&
        (action.to ? (
          <Link to={action.to} className={btn}>{action.label}</Link>
        ) : (
          <button type="button" onClick={action.onClick} className={btn}>{action.label}</button>
        ))}
    </div>
  );
}
