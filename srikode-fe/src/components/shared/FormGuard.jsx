"use client";

/**
 * Put <FormGuard /> inside a public form, then send readFormGuard(form) with the submission.
 * It adds a hidden "website" field (honeypot): people never see it, bots fill it and get ignored.
 */
export function readFormGuard(form) {
  return { website: form?.querySelector('input[name="website"]')?.value || "" };
}

/** Kept so forms can call it after submitting; nothing to reset for the honeypot. */
export function resetFormGuard() {}

export default function FormGuard() {
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", top: "auto", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );
}
