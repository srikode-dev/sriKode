"use client";

import { Bookmark } from "lucide-react";
import { useSaved, toggleSaved } from "@/lib/reader";
import useIsClient from "@/lib/useIsClient";

/**
 * Save a post for later (kept in this browser). variant: "overlay" on a card picture,
 * "icon" inline in small rows, "pill" with a label on the post page.
 */
export default function SaveButton({ post, variant = "icon", className = "" }) {
  const saved = useSaved();
  const ready = useIsClient();
  const isSaved = ready && saved.some((p) => p.slug === post.slug);
  const label = isSaved ? "Saved" : "Save for later";

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    toggleSaved(post);
  };

  const icon = <Bookmark size={variant === "pill" ? 15 : 14} className={isSaved ? "fill-current" : ""} />;

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isSaved}
        className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
          isSaved ? "border-sk-primary bg-sk-primary text-white" : "border-sk-border-strong text-sk-text-muted hover:border-sk-primary hover:text-sk-primary"
        } ${className}`}
      >
        {icon} {label}
      </button>
    );
  }

  if (variant === "overlay") {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={isSaved}
        aria-label={label}
        title={label}
        className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition ${
          isSaved ? "bg-sk-primary text-white" : "bg-black/45 text-white hover:bg-black/65"
        } ${className}`}
      >
        {icon}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isSaved}
      aria-label={label}
      title={label}
      className={`flex h-7 w-7 items-center justify-center rounded-full transition ${isSaved ? "text-sk-primary" : "text-sk-text-faint hover:text-sk-primary"} ${className}`}
    >
      {icon}
    </button>
  );
}
