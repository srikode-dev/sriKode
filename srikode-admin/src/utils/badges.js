import { useEffect, useSyncExternalStore } from "react";
import axiosInstance from "../api/axiosInstance.js";

/**
 * Counts of things waiting for a reply (pending comments, unread messages), shared by the
 * sidebar and the Inbox tabs. Checked every minute while the admin is open in the foreground,
 * and straight away after an action calls refreshBadges().
 */
let counts = { pendingComments: 0, unreadContacts: 0 };
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const refreshBadges = async () => {
  try {
    const { data } = await axiosInstance.get("/analytics/badges");
    const next = { pendingComments: data.pendingComments || 0, unreadContacts: data.unreadContacts || 0 };
    if (next.pendingComments !== counts.pendingComments || next.unreadContacts !== counts.unreadContacts) {
      counts = next;
      emit();
    }
  } catch {
    // offline or logged out: keep the last counts
  }
};

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** { pendingComments, unreadContacts, inbox } — pass poll=true in one place (the sidebar). */
export function useBadges({ poll = false } = {}) {
  const value = useSyncExternalStore(subscribe, () => counts);
  useEffect(() => {
    if (!poll) return undefined;
    refreshBadges();
    const timer = setInterval(() => document.visibilityState === "visible" && refreshBadges(), 60000);
    const onFocus = () => refreshBadges();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [poll]);
  return { ...value, inbox: value.pendingComments + value.unreadContacts };
}
