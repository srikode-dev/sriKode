"use client";

import { useState } from "react";
import { subscribeNewsletter } from "@/lib/api";
import FormGuard, { readFormGuard, resetFormGuard } from "@/components/shared/FormGuard";

export default function FooterSubscribe() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState({ state: "idle", message: "" });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    const formEl = e.currentTarget;
    setStatus({ state: "loading", message: "" });
    try {
      const res = await subscribeNewsletter(email.trim(), readFormGuard(formEl));
      setStatus({ state: res.success ? "done" : "error", message: res.message || "" });
      if (res.success) setEmail("");
    } catch (error) {
      setStatus({ state: "error", message: error.message || "Couldn't subscribe. Please try again." });
    } finally {
      resetFormGuard(formEl);
    }
  };

  if (status.state === "done") {
    return <p className="text-sm font-semibold text-green-600 dark:text-green-400">{status.message || "You're subscribed! 🎉"}</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="relative">
      <FormGuard />
      <input
        type="email"
        required
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="Your email"
        aria-label="Your email"
        className="w-full rounded-lg border border-sk-border-strong bg-sk-bg-card px-3 py-2 text-sm text-sk-text outline-none focus:border-sk-primary transition-colors duration-200 placeholder:text-sk-text-faint"
      />
      <button
        type="submit"
        disabled={status.state === "loading"}
        className="mt-3 w-full rounded-lg bg-sk-primary px-4 py-2 text-white text-sm font-semibold hover:bg-sk-primary-hover active:scale-[0.98] transition-all duration-200 disabled:opacity-60"
      >
        {status.state === "loading" ? "Subscribing…" : "Subscribe"}
      </button>
      {status.state === "error" && <p className="mt-2 text-xs text-red-500">{status.message}</p>}
    </form>
  );
}
