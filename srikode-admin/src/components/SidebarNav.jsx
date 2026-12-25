import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { NAV_SECTIONS, isItemActive } from "../utils/adminNav.js";
import { useBadges } from "../utils/badges.js";

const OPEN_KEY = "srikode_admin_nav_open";
const readOpen = () => {
  try {
    return JSON.parse(localStorage.getItem(OPEN_KEY)) || {};
  } catch {
    return {};
  }
};

// Shared look for the active item: a blue gradient with a soft glow around it
const ACTIVE =
  "bg-linear-to-r from-blue-600 to-indigo-500 text-white font-bold ring-1 ring-inset ring-white/15 " +
  "shadow-[0_0_18px_-3px_rgba(59,130,246,0.75)]";
const IDLE = "text-slate-400 hover:bg-slate-800/70 hover:text-white";

const Count = ({ n, active }) =>
  n > 0 ? (
    <span
      className={`ml-auto rounded-full px-1.5 py-px text-[10px] font-bold tabular-nums ${
        active ? "bg-white text-blue-700" : "bg-rose-500 text-white shadow-[0_0_8px_rgba(244,63,94,0.7)]"
      }`}
      aria-label={`${n} waiting`}
    >
      {n > 99 ? "99+" : n}
    </span>
  ) : null;

/** Full sidebar menu: section headings that open and close, items joined by tree lines. */
export function SidebarNav({ onNavigate }) {
  const { pathname } = useLocation();
  const badges = useBadges({ poll: true });
  const [open, setOpen] = useState(readOpen);

  const toggle = (id) =>
    setOpen((prev) => {
      const next = { ...prev, [id]: prev[id] === false };
      try {
        localStorage.setItem(OPEN_KEY, JSON.stringify(next));
      } catch {
        // private mode: just don't remember
      }
      return next;
    });

  return (
    <div className="space-y-4">
      {NAV_SECTIONS.map((section) => {
        const isOpen = open[section.id] !== false;
        const hasActive = section.items.some((i) => isItemActive(i.href, pathname));
        return (
          <div key={section.id}>
            <button
              type="button"
              onClick={() => toggle(section.id)}
              aria-expanded={isOpen}
              className="group flex w-full items-center gap-2 px-2 py-1 cursor-pointer"
            >
              <span
                className={`text-[10px] font-bold uppercase tracking-[0.16em] transition-colors ${
                  hasActive ? "text-blue-300" : "text-slate-500 group-hover:text-slate-300"
                }`}
              >
                {section.label}
              </span>
              {/* Shows where the open page is while its section is closed */}
              {hasActive && !isOpen && (
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_8px_2px_rgba(96,165,250,0.8)]" />
              )}
              <span className="h-px flex-1 bg-linear-to-r from-slate-700/80 to-transparent" />
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-500 transition-transform duration-300 group-hover:text-slate-300 ${
                  isOpen ? "" : "-rotate-90"
                }`}
              />
            </button>

            {isOpen && (
              <ul className="mt-1.5">
                {section.items.map((item, i) => {
                  const active = isItemActive(item.href, pathname);
                  const last = i === section.items.length - 1;
                  const Icon = item.icon;
                  const delay = { animationDelay: `${i * 45}ms` };
                  const line = active ? "border-blue-400" : "border-slate-600/80";
                  return (
                    <li key={item.href} className="relative pl-6">
                      {/* Tree lines: an elbow into this item, and the trunk carrying on to the next one */}
                      <span
                        aria-hidden
                        style={delay}
                        className={`sk-anim sk-draw absolute left-3 top-0 h-1/2 w-3 rounded-bl-lg border-b border-l ${line} ${
                          active ? "drop-shadow-[0_0_4px_rgba(96,165,250,0.9)]" : ""
                        }`}
                      />
                      {!last && (
                        <span aria-hidden style={delay} className="sk-anim sk-draw absolute bottom-0 left-3 top-1/2 border-l border-slate-600/80" />
                      )}
                      <Link
                        to={item.href}
                        onClick={onNavigate}
                        style={delay}
                        aria-current={active ? "page" : undefined}
                        className={`sk-anim sk-in relative my-0.5 flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition duration-200 ${
                          active ? ACTIVE : IDLE
                        }`}
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${active ? "text-white drop-shadow-[0_0_6px_rgba(255,255,255,0.6)]" : ""}`} />
                        <span className="truncate">{item.name}</span>
                        {item.badge && <Count n={badges[item.badge]} active={active} />}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Collapsed sidebar: icons only, sections split by short lines, names in hover tooltips. */
export function SidebarNavCollapsed() {
  const { pathname } = useLocation();
  const badges = useBadges({ poll: true });
  return (
    <div className="space-y-2">
      {NAV_SECTIONS.map((section, si) => (
        <div key={section.id} className="space-y-1.5">
          {si > 0 && <div className="mx-auto my-2 h-px w-8 bg-slate-700/80" title={section.label} />}
          {section.items.map((item) => {
            const active = isItemActive(item.href, pathname);
            const Icon = item.icon;
            return (
              <div key={item.href} className="group relative">
                <Link
                  to={item.href}
                  aria-label={item.name}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex h-10 w-full items-center justify-center rounded-xl transition duration-200 ${active ? ACTIVE : IDLE}`}
                >
                  <Icon className="h-5 w-5" />
                  {item.badge && badges[item.badge] > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_8px_2px_rgba(244,63,94,0.7)]" />
                  )}
                </Link>
                <div className="pointer-events-none absolute left-full top-1/2 z-50 ml-3 hidden -translate-y-1/2 whitespace-nowrap rounded-lg border border-slate-800 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-white shadow-2xl group-hover:flex">
                  <span className="mr-1.5 text-slate-500">{section.label} ·</span>
                  {item.name}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
