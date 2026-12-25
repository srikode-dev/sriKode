"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Search, X, Loader2, CornerDownLeft, Clock, History, Hash, ArrowUp, ArrowDown } from "lucide-react";
import { searchBlogs } from "@/lib/api";
import { categories } from "@/data/navigation";

const RECENT_KEY = "sk_recent_searches";

function readRecent() {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(list) ? list.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecent(term, list) {
  const next = [term, ...list.filter((x) => x.toLowerCase() !== term.toLowerCase())].slice(0, 5);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {}
  return next;
}

/** The title with the searched words picked out */
function Highlight({ text = "", term }) {
  const words = term.split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words.length) return text;
  const parts = text.split(new RegExp(`(${words.join("|")})`, "gi"));
  return parts.map((p, i) =>
    i % 2 ? (
      <mark key={i} className="rounded-sm bg-sk-primary/15 px-0.5 text-sk-primary-text">{p}</mark>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    )
  );
}

const Key = ({ children }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-sk-border-strong bg-sk-bg px-1 font-sans text-[10px] font-semibold text-sk-text-muted">
    {children}
  </kbd>
);

/**
 * Search button for the header, and the search window it opens (also Ctrl/Cmd + K or "/").
 * Results come from the API as the reader types.
 */
export default function SearchDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState([]);
  const inputRef = useRef(null);

  const openSearch = () => {
    setRecent(readRecent());
    setOpen(true);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName) || e.target?.isContentEditable;
      if ((e.key === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setRecent(readRecent());
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Focus the box and stop the page scrolling behind
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Search as they type (waits for a short pause)
  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await searchBlogs(term, ctrl.signal);
        setResults(found);
        setActive(0);
      } catch (err) {
        if (err.name !== "AbortError") setResults([]);
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  const shown = term.length < 2 ? [] : results;

  const close = () => {
    setOpen(false);
    setQ("");
    setResults([]);
  };

  const go = (href) => {
    if (term.length >= 2) setRecent(saveRecent(term, recent));
    close();
    router.push(href);
  };

  const pickResult = () => {
    if (term.length >= 2) setRecent(saveRecent(term, recent));
    close();
  };

  const clearRecent = () => {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {}
    setRecent([]);
  };

  const onInputKey = (e) => {
    if (e.key === "Escape") close();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && shown[active]) {
      e.preventDefault();
      go(`/blog/${shown[active].slug}`);
    }
  };

  const dialog = (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/50 p-3 pt-[8vh] backdrop-blur-sm sm:p-6 sm:pt-[12vh]" onMouseDown={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search posts"
        onMouseDown={(e) => e.stopPropagation()}
        className="sk-pop flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-sk-border bg-sk-bg-card shadow-2xl ring-1 ring-black/5"
      >
        {/* Search box */}
        <div className="flex items-center gap-3 border-b border-sk-border px-4 sm:px-5">
          {loading ? <Loader2 size={20} className="shrink-0 animate-spin text-sk-primary" /> : <Search size={20} className="shrink-0 text-sk-primary" />}
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onInputKey}
            placeholder="What do you want to learn today?"
            aria-label="Search"
            className="h-14 min-w-0 flex-1 bg-transparent text-base text-sk-text outline-none placeholder:text-sk-text-faint sm:h-16 sm:text-lg"
          />
          {q && (
            <button type="button" onClick={() => setQ("")} className="shrink-0 text-xs font-semibold text-sk-text-faint hover:text-sk-text">
              Clear
            </button>
          )}
          <button type="button" onClick={close} aria-label="Close search" className="shrink-0 rounded-full p-1.5 text-sk-text-faint transition hover:bg-sk-bg-subtle hover:text-sk-text sm:hidden">
            <X size={18} />
          </button>
          <span className="hidden sm:block"><Key>Esc</Key></span>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-2 sm:p-3">
          {term.length < 2 ? (
            <div className="space-y-5 p-2">
              {recent.length > 0 && (
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-widest text-sk-text-faint">Recent searches</p>
                    <button type="button" onClick={clearRecent} className="text-[11px] font-semibold text-sk-text-faint hover:text-sk-primary">
                      Clear
                    </button>
                  </div>
                  <ul className="space-y-0.5">
                    {recent.map((r) => (
                      <li key={r}>
                        <button
                          type="button"
                          onClick={() => setQ(r)}
                          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm text-sk-text transition hover:bg-sk-bg-subtle"
                        >
                          <History size={15} className="shrink-0 text-sk-text-faint" />
                          <span className="truncate">{r}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-widest text-sk-text-faint">Browse topics</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {categories.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/category/${c.slug}`}
                      onClick={close}
                      className="group flex items-center gap-2 rounded-xl border border-sk-border px-3 py-2.5 text-sm font-medium text-sk-text transition hover:border-sk-primary hover:bg-sk-primary-light/40 hover:text-sk-primary"
                    >
                      <Hash size={14} className="shrink-0 text-sk-text-faint group-hover:text-sk-primary" />
                      <span className="truncate">{c.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ) : shown.length === 0 && !loading ? (
            <div className="px-4 py-12 text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-sk-bg-subtle text-sk-text-faint">
                <Search size={20} />
              </span>
              <p className="text-sm font-semibold text-sk-text">Nothing found for “{term}”</p>
              <p className="mt-1 text-xs text-sk-text-muted">Try a shorter word, or a topic like React or CSS.</p>
            </div>
          ) : (
            <>
              <p className="px-2.5 pb-2 pt-1 text-[11px] font-bold uppercase tracking-widest text-sk-text-faint">
                {loading && !shown.length ? "Searching…" : `${shown.length} post${shown.length === 1 ? "" : "s"}`}
              </p>
              <ul className="space-y-1">
                {shown.map((b, i) => (
                  <li key={b._id || b.slug}>
                    <Link
                      href={`/blog/${b.slug}`}
                      onClick={pickResult}
                      onMouseEnter={() => setActive(i)}
                      className={`flex items-center gap-3 rounded-xl border p-2.5 transition ${
                        i === active ? "border-sk-primary/30 bg-sk-primary-light/50" : "border-transparent"
                      }`}
                    >
                      <span className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-sk-bg-subtle">
                        <Image src={b.coverImage || "/placeholder-banner.webp"} alt="" fill sizes="80px" className="object-cover" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-1 text-sm font-semibold text-sk-text">
                          <Highlight text={b.title} term={term} />
                        </span>
                        <span className="mt-1 flex items-center gap-2 text-[11px] text-sk-text-muted">
                          {b.category && (
                            <span className="rounded-full bg-sk-primary-light px-2 py-0.5 font-semibold text-sk-primary-text">{b.category}</span>
                          )}
                          {b.readingTime && (
                            <span className="flex items-center gap-1">
                              <Clock size={11} /> {b.readingTime}
                            </span>
                          )}
                        </span>
                      </span>
                      <CornerDownLeft size={15} className={`hidden shrink-0 sm:block ${i === active ? "text-sk-primary" : "text-transparent"}`} />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        {/* Key hints */}
        <div className="hidden items-center gap-4 border-t border-sk-border bg-sk-bg-subtle/60 px-5 py-2.5 text-[11px] text-sk-text-muted sm:flex">
          <span className="flex items-center gap-1.5">
            <Key><ArrowUp size={10} /></Key>
            <Key><ArrowDown size={10} /></Key> move
          </span>
          <span className="flex items-center gap-1.5">
            <Key><CornerDownLeft size={10} /></Key> open
          </span>
          <span className="flex items-center gap-1.5">
            <Key>Esc</Key> close
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={openSearch}
        aria-label="Search posts"
        title="Search (Ctrl K)"
        className="flex h-9 w-9 items-center justify-center rounded-full border border-sk-border-strong bg-sk-bg-card/60 text-sk-text-muted transition hover:border-sk-primary hover:text-sk-primary"
      >
        <Search size={16} />
      </button>

      {open && createPortal(dialog, document.body)}
    </>
  );
}
