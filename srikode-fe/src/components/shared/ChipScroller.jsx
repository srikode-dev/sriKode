"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * One row of chips that scrolls sideways, however many there are.
 * Soft fades and arrow buttons show up only on the side that has more to see.
 */
export default function ChipScroller({ children, label, activeKey, className = "" }) {
  const rowRef = useRef(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [measure]);

  // Keep the picked chip in view
  useEffect(() => {
    const el = rowRef.current;
    const active = el?.querySelector('[aria-pressed="true"], [aria-current="page"]');
    if (!el || !active) return;
    const start = active.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    const end = start + active.offsetWidth;
    if (start < el.scrollLeft || end > el.scrollLeft + el.clientWidth) {
      el.scrollTo({ left: start - 40, behavior: "smooth" });
    }
  }, [activeKey]);

  const nudge = (dir) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: "smooth" });
  };

  const arrow =
    "absolute top-1/2 z-10 hidden h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full border border-sk-border-strong bg-sk-bg-card text-sk-text-muted shadow-sm transition hover:border-sk-primary hover:text-sk-primary sm:flex";

  return (
    <div className={`relative ${className}`}>
      <div
        ref={rowRef}
        role="toolbar"
        aria-label={label}
        className="no-scrollbar flex snap-x gap-2 overflow-x-auto scroll-smooth py-0.5"
      >
        {children}
      </div>

      {/* Fades */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 w-12 bg-linear-to-r from-(--sk-bg) to-transparent transition-opacity ${edges.left ? "opacity-100" : "opacity-0"}`}
      />
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-linear-to-l from-(--sk-bg) to-transparent transition-opacity ${edges.right ? "opacity-100" : "opacity-0"}`}
      />

      {edges.left && (
        <button type="button" aria-label="Scroll left" onClick={() => nudge(-1)} className={`${arrow} left-0`}>
          <ChevronLeft size={16} />
        </button>
      )}
      {edges.right && (
        <button type="button" aria-label="Scroll right" onClick={() => nudge(1)} className={`${arrow} right-0`}>
          <ChevronRight size={16} />
        </button>
      )}
    </div>
  );
}
