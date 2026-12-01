"use client";

import { Menu, Monitor, Moon, Sun } from "lucide-react";
import { usePathname } from "next/navigation";
import { BrandMark, SegmentedControl, type SegmentedControlOption } from "@/components/ui";
import { useStudyCore } from "@/state";
import type { ThemePreference } from "@/types";
import { CommandPalette } from "./CommandPalette";
import { getNavItemByPathname } from "./navigation";

export interface HeaderProps {
  onOpenMobileNav: () => void;
  mobileNavOpen: boolean;
}

const THEME_OPTIONS: readonly SegmentedControlOption<ThemePreference>[] = [
  {
    value: "light",
    label: "Claro",
    ariaLabel: "Ativar tema claro",
    icon: <Sun className="h-3.5 w-3.5" />,
  },
  {
    value: "dark",
    label: "Escuro",
    ariaLabel: "Ativar tema escuro",
    icon: <Moon className="h-3.5 w-3.5" />,
  },
  {
    value: "system",
    label: "Sistema",
    ariaLabel: "Seguir tema do sistema",
    icon: <Monitor className="h-3.5 w-3.5" />,
  },
] as const;

export function Header({ onOpenMobileNav, mobileNavOpen }: HeaderProps) {
  const pathname = usePathname();
  const current = getNavItemByPathname(pathname);
  const { state, dispatch } = useStudyCore();
  const currentTheme = state.envelope.preferences.theme;

  return (
    <header className="study-topbar sticky top-0 z-30 flex h-14 lg:h-16 items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 px-3 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileNav}
          aria-label="Abrir menu de navegação"
          aria-controls="mobile-nav-drawer"
          aria-expanded={mobileNavOpen}
          className="inline-flex h-11 w-11 -ml-1 shrink-0 items-center justify-center rounded-md text-[var(--text-secondary)] transition-colors duration-150 hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="lg:hidden">
          <BrandMark size="sm" />
        </div>
        <h1 className="truncate text-[15px] font-semibold tracking-tight text-[var(--text-primary)] sm:text-base">
          {current.label}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
        <CommandPalette disabled={mobileNavOpen} envelope={state.envelope} writable={state.status !== "corrupted" && state.status !== "loading"} onComplete={id => dispatch({ type: "SET_ASSIGNMENT_STATUS", id, status: "completed" })} />
        <SegmentedControl
          ariaLabel="Selecionar tema da interface"
          value={currentTheme}
          onChange={(theme) => dispatch({ type: "SET_THEME", theme })}
          options={THEME_OPTIONS}
          size="sm"
          hideLabelsBelowSm
        />
      </div>
    </header>
  );
}
