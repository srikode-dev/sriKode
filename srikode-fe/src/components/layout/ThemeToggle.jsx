"use client";

import useIsClient from "@/lib/useIsClient";
import { useTheme } from "@/context/ThemeContext";
import { FiSun, FiMoon } from "react-icons/fi";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const mounted = useIsClient();

  if (!mounted) {
    return <div className="h-9 w-9 rounded-full" />;
  }

  return (
    <button
      onClick={toggleTheme}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className="flex h-9 w-9 items-center justify-center rounded-full border border-sk-border-strong bg-sk-bg-card/60 text-sk-text-muted transition hover:border-sk-primary hover:text-sk-primary active:scale-95"
    >
      {theme === "dark" ? <FiSun size={16} className="text-sk-primary" /> : <FiMoon size={16} />}
    </button>
  );
}
