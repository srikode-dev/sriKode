import { useEffect, useSyncExternalStore } from "react";
import axiosInstance from "../api/axiosInstance.js";
import useCmsStore from "../store/cmsStore.js";
import { activeEvent, dayString } from "./festivals.js";

/**
 * Today's festival from the list saved in Site Settings → Festivals, for the header clock and the
 * dashboard banner. Loads the list once, and follows any change saved on the Festivals page.
 */
let events = null;
let loading = false;
const subs = new Set();

const setEvents = (list) => {
  events = list;
  subs.forEach((fn) => fn());
};

// Saved on the Festivals page (or any settings page): pick up the new list straight away
useCmsStore.subscribe((s) => {
  if (s.config?.festive && s.config.festive.events !== events) setEvents(s.config.festive.events || []);
});

async function load() {
  if (loading || events) return;
  loading = true;
  try {
    const { data } = await axiosInstance.get("/cms");
    setEvents(data?.config?.festive?.events || []);
  } catch {
    setEvents([]);
  } finally {
    loading = false;
  }
}

const subscribe = (fn) => {
  subs.add(fn);
  return () => subs.delete(fn);
};

/** The festival live on the given date, or null. */
export default function useFestival(now = new Date()) {
  const list = useSyncExternalStore(subscribe, () => events);
  useEffect(() => {
    load();
  }, []);
  return activeEvent(list || [], dayString(now));
}
