"use client";

import { useState } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { useVotes, rememberVote } from "@/lib/reader";
import { sendHelpfulVote } from "@/lib/api";
import useIsClient from "@/lib/useIsClient";

/** "Was this post helpful?" at the end of a post. The author sees the counts in the admin. */
export default function HelpfulVote({ slug }) {
  const votes = useVotes();
  const ready = useIsClient();
  const [busy, setBusy] = useState(false);
  const current = ready ? votes[slug] : undefined;

  const vote = async (v) => {
    if (busy || v === current) return;
    setBusy(true);
    const previous = current;
    rememberVote(slug, v);
    try {
      const ok = await sendHelpfulVote(slug, v, previous);
      if (!ok) rememberVote(slug, previous); // put it back if it didn't count
    } catch {
      rememberVote(slug, previous);
    } finally {
      setBusy(false);
    }
  };

  const btn = (v, Icon, label) => (
    <button
      type="button"
      onClick={() => vote(v)}
      disabled={busy}
      aria-pressed={current === v}
      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition disabled:opacity-70 ${
        current === v
          ? v === "yes"
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-rose-500 bg-rose-500 text-white"
          : "border-sk-border-strong text-sk-text-muted hover:border-sk-primary hover:text-sk-primary"
      }`}
    >
      <Icon size={15} className={current === v ? "fill-current" : ""} /> {label}
    </button>
  );

  return (
    <div className="my-8 flex flex-col items-center gap-3 rounded-2xl border border-sk-border bg-sk-bg-card p-5 text-center sm:flex-row sm:justify-between sm:text-left">
      <div>
        <p className="font-bold text-sk-text">{current ? "Thanks for letting us know!" : "Was this post helpful?"}</p>
        <p className="mt-0.5 text-xs text-sk-text-muted">
          {current === "no" ? "Sorry it missed the mark. A comment below helps us fix it." : current ? "It helps decide what to write next." : "One tap, no sign-up."}
        </p>
      </div>
      <div className="flex gap-2">
        {btn("yes", ThumbsUp, "Yes")}
        {btn("no", ThumbsDown, "No")}
      </div>
    </div>
  );
}
