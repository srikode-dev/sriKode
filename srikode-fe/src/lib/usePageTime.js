import { useSyncExternalStore } from "react";

const noop = () => () => {};
let openedAt = 0;
const read = () => (openedAt ||= Date.now());

/** When the page was opened in the browser (0 while server-rendering and hydrating). */
export default function usePageTime() {
  return useSyncExternalStore(noop, read, () => 0);
}
