"use client";

import { useSyncExternalStore } from "react";

/**
 * Things the site remembers for a reader, kept only in their own browser (no account, nothing
 * sent anywhere): saved posts, posts they've finished, the post they were part-way through,
 * and their "was this helpful?" votes.
 */
const KEYS = { saved: "sk_saved", read: "sk_read", reading: "sk_reading", votes: "sk_votes" };
const EMPTY = { saved: [], read: [], reading: null, votes: {} };

const listeners = new Set();
const cache = {}; // key -> { raw, value } so snapshots stay the same object between renders

function load(name) {
  if (typeof window === "undefined") return EMPTY[name];
  let raw = null;
  try {
    raw = localStorage.getItem(KEYS[name]);
  } catch {
    // storage blocked (private mode): behave as empty
  }
  if (cache[name]?.raw === raw) return cache[name].value;
  let value = EMPTY[name];
  try {
    value = raw ? JSON.parse(raw) ?? EMPTY[name] : EMPTY[name];
  } catch {
    value = EMPTY[name];
  }
  cache[name] = { raw, value };
  return value;
}

function save(name, value) {
  try {
    if (value === null) localStorage.removeItem(KEYS[name]);
    else localStorage.setItem(KEYS[name], JSON.stringify(value));
  } catch {
    // storage full or blocked: the choice just isn't remembered
  }
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  const onStorage = (e) => {
    if (!e.key || Object.values(KEYS).includes(e.key)) fn();
  };
  window.addEventListener("storage", onStorage); // other tabs
  return () => {
    listeners.delete(fn);
    window.removeEventListener("storage", onStorage);
  };
}

const useStore = (name) => useSyncExternalStore(subscribe, () => load(name), () => EMPTY[name]);

/** The bits of a post worth remembering for lists. */
export const postSummary = (p) => ({
  slug: p.slug,
  title: p.title,
  coverImage: p.coverImage || "",
  category: p.category || "",
  readingTime: p.readingTime || "",
});

// ── Saved for later ──
export const useSaved = () => useStore("saved");
export function toggleSaved(post) {
  const list = load("saved");
  const exists = list.some((p) => p.slug === post.slug);
  save("saved", exists ? list.filter((p) => p.slug !== post.slug) : [{ ...postSummary(post), savedAt: Date.now() }, ...list].slice(0, 200));
  return !exists;
}

// ── Finished posts ──
export const useReadSlugs = () => useStore("read");
export function markRead(slug) {
  const list = load("read");
  if (!list.includes(slug)) save("read", [slug, ...list].slice(0, 500));
}

// ── The post they were part-way through ──
export const useReading = () => useStore("reading");
export function rememberReading(post, progress) {
  save("reading", { ...postSummary(post), progress: Math.round(progress), at: Date.now() });
}
export function forgetReading(slug) {
  const current = load("reading");
  if (!slug || current?.slug === slug) save("reading", null);
}

// ── Helpful votes ──
export const useVotes = () => useStore("votes");
export function rememberVote(slug, vote) {
  save("votes", { ...load("votes"), [slug]: vote });
}
