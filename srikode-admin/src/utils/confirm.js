import { useSyncExternalStore } from "react";

/**
 * Themed replacement for window.confirm / window.prompt.
 *   if (!(await confirmAction({ title, message, confirmLabel, danger: true }))) return;
 * typeToConfirm: the word the person must type before the button unlocks (for big deletes).
 */
let current = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const confirmAction = (opts) =>
  new Promise((resolve) => {
    current?.resolve(false);
    current = { confirmLabel: "Confirm", cancelLabel: "Cancel", ...opts, resolve };
    emit();
  });

export const closeConfirm = (answer) => {
  if (!current) return;
  current.resolve(answer);
  current = null;
  emit();
};

export const useConfirmState = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current
  );
