"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/ThemeProvider";

export default function ThemeToggle({
  className = "",
}: {
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";
  const label = dark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      className={`icon-btn theme-toggle ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      aria-pressed={dark}
    >
      <Sun
        className="theme-icon theme-icon-sun"
        size={17}
        strokeWidth={2}
        aria-hidden="true"
      />
      <Moon
        className="theme-icon theme-icon-moon"
        size={17}
        strokeWidth={2}
        aria-hidden="true"
      />
    </button>
  );
}
