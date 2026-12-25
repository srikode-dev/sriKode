import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, FileText, CornerDownLeft, ArrowUp, ArrowDown } from "lucide-react";
import { NAV_SECTIONS, QUICK_LINKS } from "../utils/adminNav.js";
import useBlogStore from "../store/blogStore.js";

import { OPEN_SEARCH_EVENT } from "../utils/search.js";

const PAGES = NAV_SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, desc: i.desc || s.label, group: "Pages" })));
const LINKS = QUICK_LINKS.map((l) => ({ ...l, group: "Shortcuts" }));

// Every word typed must appear somewhere in the item
const matches = (q, ...fields) => {
  const hay = fields.filter(Boolean).join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
};

/** Quick search: Ctrl + K (or the search button in the top bar) jumps to any page, shortcut or post. */
export default function CommandPalette() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  return open ? <Palette onClose={() => setOpen(false)} /> : null;
}

function Palette({ onClose }) {
  const navigate = useNavigate();
  const { blogs, fetchBlogs } = useBlogStore();
  const [q, setQ] = useState("");
  const [index, setIndex] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    if (!blogs.length) fetchBlogs();
  }, [blogs.length, fetchBlogs]);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    if (!query) return [...PAGES, ...LINKS.slice(0, 4)];
    const posts = blogs
      .filter((b) => matches(query, b.title, b.category, b.tags?.join(" ")))
      .slice(0, 6)
      .map((b) => ({
        name: b.title,
        href: `/blogs/edit/${b._id}`,
        icon: FileText,
        desc: `${b.isPublished ? "Live" : b.scheduledAt ? "Scheduled" : "Draft"} · ${b.category || "Post"}`,
        group: "Posts",
      }));
    return [
      ...PAGES.filter((p) => matches(query, p.name, p.desc)),
      ...LINKS.filter((l) => matches(query, l.name, l.desc, l.keywords)),
      ...posts,
    ];
  }, [q, blogs]);

  // Keep the highlighted row valid as the results change (adjusted while rendering)
  const safeIndex = Math.min(index, Math.max(results.length - 1, 0));

  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${safeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [safeIndex]);

  const go = (item) => {
    if (!item) return;
    onClose();
    navigate(item.href);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((safeIndex + 1) % Math.max(results.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((safeIndex - 1 + results.length) % Math.max(results.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[safeIndex]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  let lastGroup = null;
  return (
    <div className="sk-fade fixed inset-0 z-[60] flex items-start justify-center bg-slate-900/50 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Quick search"
        className="sk-pop w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl ring-1 ring-blue-500/10"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <Search className="h-5 w-5 shrink-0 text-blue-600" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages, settings and posts…"
            className="h-14 w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
            role="combobox"
            aria-expanded="true"
            aria-controls="sk-search-list"
          />
          <kbd className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 sm:block">Esc</kbd>
        </div>

        <ul id="sk-search-list" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <li className="px-4 py-10 text-center text-sm text-slate-400">Nothing matches “{q}”.</li>
          )}
          {results.map((item, i) => {
            const Icon = item.icon;
            const header = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const active = i === safeIndex;
            return (
              <li key={item.group + item.href + item.name} role="none">
                {header && <p className="px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">{header}</p>}
                <button
                  type="button"
                  role="option"
                  aria-selected={active}
                  data-i={i}
                  onMouseMove={() => i !== safeIndex && setIndex(i)}
                  onClick={() => go(item)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition cursor-pointer ${
                    active ? "bg-linear-to-r from-blue-600 to-indigo-500 text-white shadow-[0_0_16px_-4px_rgba(59,130,246,0.7)]" : "text-slate-700"
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${active ? "bg-white/15" : "bg-slate-100 text-slate-500"}`}>
                    {Icon && <Icon className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{item.name}</span>
                    {item.desc && <span className={`block truncate text-xs ${active ? "text-blue-100" : "text-slate-400"}`}>{item.desc}</span>}
                  </span>
                  {active && <CornerDownLeft className="h-4 w-4 shrink-0 opacity-80" />}
                </button>
              </li>
            );
          })}
        </ul>

        <div className="flex items-center gap-4 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-400">
          <span className="flex items-center gap-1"><ArrowUp className="h-3 w-3" /><ArrowDown className="h-3 w-3" /> to move</span>
          <span className="flex items-center gap-1"><CornerDownLeft className="h-3 w-3" /> to open</span>
          <span className="ml-auto">Ctrl + K anytime</span>
        </div>
      </div>
    </div>
  );
}
