import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** false while server-rendering and hydrating, true in the browser afterwards. */
export default function useIsClient() {
  return useSyncExternalStore(noop, () => true, () => false);
}
