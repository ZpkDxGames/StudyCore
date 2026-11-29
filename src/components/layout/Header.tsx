"use client";

import { Menu, Monitor, Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui";
import { useStudyCore } from "@/state";
import type { ThemePreference } from "@/types";
import { getNavItemByPathname } from "./navigation";

export interface HeaderProps {
  onOpenMobileNav: () => void;
  mobileNavOpen: boolean;
}

const THEME_CYCLE: Record<ThemePreference, ThemePreference> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const THEME_LABELS: Record<ThemePreference, string> = {
  system: "Sistema",
  light: "Claro",
  dark: "Escuro",
};

export function Header({ onOpenMobileNav, mobileNavOpen }: HeaderProps) {
  const pathname = usePathname();
  const current = getNavItemByPathname(pathname);
  const { state, dispatch } = useStudyCore();
  const currentTheme = state.envelope.preferences.theme;

  const ThemeIcon =
    currentTheme === "light" ? Sun : currentTheme === "dark" ? Moon : Monitor;

  const handleCycleTheme = () => {
    dispatch({ type: "SET_THEME", theme: THEME_CYCLE[currentTheme] });
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Abrir menu de navegação"
          aria-controls="mobile-nav-drawer"
          aria-expanded={mobileNavOpen}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] lg:hidden"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold tracking-tight text-[var(--text-primary)] sm:text-lg">
            {current.label}
          </h1>
          <p className="hidden truncate text-xs text-[var(--text-muted)] md:block">
            {current.description}
          </p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleCycleTheme}
          aria-label={`Tema atual: ${THEME_LABELS[currentTheme]}. Clique para alternar.`}
        >
          <ThemeIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Tema: {THEME_LABELS[currentTheme]}</span>
          <span className="sm:hidden">{THEME_LABELS[currentTheme]}</span>
        </Button>
      </div>
    </header>
  );
}
