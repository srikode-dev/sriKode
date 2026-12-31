"use client";

import { useState } from "react";
import { Send, CheckCircle } from "lucide-react";
import { subscribeNewsletter } from "@/lib/api";
import FormGuard, { readFormGuard, resetFormGuard } from "@/components/shared/FormGuard";
import FormError, { failMessage } from "@/components/shared/FormError";

export default function NewsletterCTA({ data }) {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [doneMessage, setDoneMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");

  const heading = data?.heading || "Never Miss a Tutorial";
  const subtitle = data?.subheading || data?.subtitle || "Get the latest web development tutorials, projects and tips delivered straight to your inbox. No spam — ever.";
  const buttonText = data?.buttonText || "Subscribe";
  // No made-up reader numbers: the admin can write its own line in the newsletter settings
  const disclaimer = data?.disclaimer || "Free, no spam. Unsubscribe anytime.";
  const badge = data?.badge;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!email.trim()) return;
    const formEl = e.currentTarget;

    setLoading(true);
    try {
      const res = await subscribeNewsletter(email, readFormGuard(formEl));
      resetFormGuard(formEl);
      if (res.success) {
        setDoneMessage(res.message || "");
        setSubmitted(true);
        setEmail("");
      } else {
        setFormError(res.message || "That didn't work. Please try again.");
      }
    } catch (error) {
      setFormError(failMessage(error, "That didn't work. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section
      // Phones already get the signup between the posts and in the footer
      className="hidden py-16 sm:block"
      style={{
        backgroundColor: "var(--sk-bg-subtle)",
        borderTop: "1px solid var(--sk-border)",
        borderBottom: "1px solid var(--sk-border)",
      }}
    >
      <div className="mx-auto max-w-2xl px-4 text-center">
        {/* Icon accent */}
        <div
          className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg"
          style={{ backgroundColor: "var(--sk-primary)", boxShadow: "0 8px 24px color-mix(in srgb, var(--sk-primary) 35%, transparent)" }}
        >
          <Send size={24} />
        </div>

        {badge && (
          <div className="mb-2">
            <span
              className="inline-block rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider"
              style={{
                backgroundColor: "var(--sk-primary-light)",
                color: "var(--sk-primary-text)",
              }}
            >
              {badge}
            </span>
          </div>
        )}

        <h2
          className="text-3xl font-extrabold md:text-4xl"
          style={{ color: "var(--sk-text)" }}
        >
          {heading}
        </h2>
        <p
          className="mt-3 text-base"
          style={{ color: "var(--sk-text-muted)" }}
        >
          {subtitle}
        </p>

        {submitted ? (
          <div
            className="mt-8 flex items-center justify-center gap-3 rounded-xl border px-6 py-5"
            style={{
              backgroundColor: "rgba(34,197,94,0.08)",
              borderColor: "rgba(34,197,94,0.3)",
              color: "#16a34a",
            }}
          >
            <CheckCircle size={22} className="text-green-500" />
            <span className="font-semibold dark:text-green-400">{doneMessage || "Almost done! Check your inbox to confirm your subscription."}</span>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mt-8 flex flex-col gap-3 sm:flex-row sm:gap-0"
          >
            <FormGuard />
            <input
              id="newsletter-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address..."
              required
              className="flex-1 rounded-xl border px-5 py-3.5 text-sm outline-none sm:rounded-r-none sm:rounded-l-xl focus:ring-2"
              style={{
                backgroundColor: "var(--sk-bg-card)",
                borderColor: "var(--sk-border-strong)",
                color: "var(--sk-text)",
                "--tw-ring-color": "color-mix(in srgb, var(--sk-primary) 20%, transparent)",
              }}
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold text-white shadow transition active:scale-95 disabled:opacity-60 sm:rounded-l-none sm:rounded-r-xl"
              style={{
                backgroundColor: "var(--sk-primary)",
              }}
              onMouseEnter={(e) => e.currentTarget.style.backgroundColor = "var(--sk-primary-hover)"}
              onMouseLeave={(e) => e.currentTarget.style.backgroundColor = "var(--sk-primary)"}
            >
              {loading ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <Send size={15} />
                  {buttonText}
                </>
              )}
            </button>
          </form>
        )}
        <FormError message={formError} className="mx-auto mt-3 max-w-md" />

        <p
          className="mt-4 text-xs"
          style={{ color: "var(--sk-text-faint)" }}
        >
          {disclaimer}
        </p>
      </div>
    </section>
  );
}
