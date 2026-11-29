"use client";

import { useEffect } from "react";
import { resolveEffectiveTheme } from "@/lib/domain";
import { useStudyCore } from "@/state";

export function ThemeEffect() {
  const { state } = useStudyCore();
  const theme = state.envelope.preferences.theme;

  useEffect(() => {
    if (state.status === "loading") {
      return;
    }

    const root = document.documentElement;
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");

    const applyTheme = () => {
      const effective = resolveEffectiveTheme(theme, mediaQuery.matches);
      const isDark = effective === "dark";
      root.classList.toggle("dark", isDark);
      root.classList.toggle("light", !isDark);
      root.dataset.theme = effective;
    };

    applyTheme();

    if (theme !== "system") {
      return;
    }

    mediaQuery.addEventListener("change", applyTheme);
    return () => {
      mediaQuery.removeEventListener("change", applyTheme);
    };
  }, [state.status, theme]);

  return null;
}
