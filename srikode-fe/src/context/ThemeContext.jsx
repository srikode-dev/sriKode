"use client";

import { createContext, useContext, useState } from "react";

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  // The inline script in the root layout applies the saved theme before the first paint,
  // so the browser starts from that; the server always renders "light".
  const [theme, setThemeState] = useState(() =>
    typeof document !== "undefined" && document.documentElement.classList.contains("dark") ? "dark" : "light"
  );

  const setTheme = (next) => {
    setThemeState((prev) => {
      const value = typeof next === "function" ? next(prev) : next;
      document.documentElement.classList.toggle("dark", value === "dark");
      try { localStorage.setItem("theme", value); } catch { /* storage blocked */ }
      return value;
    });
  };

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
