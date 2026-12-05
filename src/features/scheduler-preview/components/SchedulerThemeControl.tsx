"use client";

import { Contrast, Moon, Sun } from "lucide-react";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { SchedulerTheme } from "../types";

export interface SchedulerThemeControlProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly variant: "sidebar" | "compact";
  readonly onThemeChange: (theme: SchedulerTheme) => void;
}

/**
 * Labeled three-choice ephemeral theme selector (Claro / Escuro / OLED)
 * shared by desktop sidebar and compact viewport header chrome.
 */
export function SchedulerThemeControl({
  copy,
  theme,
  variant,
  onThemeChange,
}: SchedulerThemeControlProps) {
  const options: readonly {
    readonly value: SchedulerTheme;
    readonly label: string;
    readonly icon: "sun" | "moon" | "oled";
  }[] = [
    { value: "light", label: copy.controls.themeLight, icon: "sun" },
    { value: "dark", label: copy.controls.themeDark, icon: "moon" },
    { value: "oled", label: copy.controls.themeOled, icon: "oled" },
  ];

  const isSidebar = variant === "sidebar";

  return (
    <div
      role="group"
      aria-label={copy.controls.themeLabel}
      data-sc5-theme-control={variant}
      className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-1"
    >
      {options.map((option) => {
        const isActive = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            data-sc5-theme-option={option.value}
            aria-pressed={isActive}
            onClick={() => onThemeChange(option.value)}
            className={`sc5-focus-ring sc5-press flex min-h-11 items-center justify-center rounded-lg text-[11px] font-semibold transition-colors ${
              isSidebar
                ? "flex-col gap-0.5 px-1 py-1.5"
                : "gap-1 px-2 py-1.5 sm:text-xs"
            } ${
              isActive
                ? "sc5-raised-pill border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] text-[var(--sc5-text)]"
                : "border border-transparent text-[var(--sc5-text-muted)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
            }`}
          >
            {option.icon === "sun" ? (
              <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : option.icon === "moon" ? (
              <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Contrast className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
