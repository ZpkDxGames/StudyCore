"use client";

import {
  ArrowLeft,
  Calendar,
  Database,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { SchedulerTheme } from "../types";

export interface SchedulerSidebarProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly hasUndoableMove: boolean;
  readonly onThemeChange: (theme: SchedulerTheme) => void;
  readonly onLoadFixture: () => void;
  readonly onResetFixture: () => void;
  readonly onClearFixture: () => void;
  readonly onFocusSchedule: () => void;
}

function StudyCoreGridLogo() {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--sc5-accent)] text-[var(--sc5-accent-ink)]"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
        <rect x="4" y="4" width="6.5" height="6.5" rx="1.6" fill="currentColor" />
        <rect
          x="13.5"
          y="4"
          width="6.5"
          height="6.5"
          rx="1.6"
          fill="currentColor"
          opacity="0.72"
        />
        <rect
          x="4"
          y="13.5"
          width="6.5"
          height="6.5"
          rx="1.6"
          fill="currentColor"
          opacity="0.72"
        />
        <rect
          x="13.5"
          y="13.5"
          width="6.5"
          height="6.5"
          rx="1.6"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}

export function SchedulerSidebar({
  copy,
  theme,
  fixtureLoaded,
  hasUndoableMove,
  onThemeChange,
  onLoadFixture,
  onResetFixture,
  onClearFixture,
  onFocusSchedule,
}: SchedulerSidebarProps) {
  return (
    <aside
      aria-label="Navegação e controles da prévia"
      className="sc5-panel hidden w-[212px] shrink-0 flex-col justify-between rounded-2xl p-4 lg:flex xl:w-[228px]"
    >
      <div className="space-y-6">
        {/* Brand header */}
        <div className="flex items-center gap-3 px-1">
          <StudyCoreGridLogo />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold tracking-tight text-[var(--sc5-text)]">
              {copy.brand.name}
            </p>
            <p className="truncate text-[10px] font-semibold tracking-[0.08em] text-[var(--sc5-text-muted)]">
              {copy.brand.subtitle}
            </p>
          </div>
        </div>

        {/* Active preview navigation (omitting unimplemented routes) */}
        <nav aria-label={copy.brand.sectionLabel} className="space-y-1.5">
          <p className="px-2.5 text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
            {copy.brand.sectionLabel}
          </p>
          <button
            type="button"
            aria-current="page"
            onClick={onFocusSchedule}
            className="sc5-focus-ring flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-3 py-2 text-left text-sm font-semibold text-[var(--sc5-accent-soft-ink)] transition-colors"
          >
            <span
              className="h-4 w-1 shrink-0 rounded-full bg-[var(--sc5-accent)]"
              aria-hidden="true"
            />
            <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.brand.navPlan}</span>
          </button>

          <Link
            href="/"
            className="sc5-focus-ring flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.brand.backToLegacy}</span>
          </Link>
        </nav>

        {/* Real theme switcher scoped in memory */}
        <div className="space-y-2 border-t border-[var(--sc5-border)] pt-4">
          <p className="px-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
            {copy.controls.themeLabel}
          </p>
          <div
            role="group"
            aria-label={copy.controls.themeLabel}
            className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--sc5-surface-subtle)] p-1"
          >
            <button
              type="button"
              aria-pressed={theme === "light"}
              onClick={() => onThemeChange("light")}
              className={`sc5-focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                theme === "light"
                  ? "bg-[var(--sc5-surface)] text-[var(--sc5-text)] shadow-xs"
                  : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
              }`}
            >
              <Sun className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.themeLight}</span>
            </button>
            <button
              type="button"
              aria-pressed={theme === "dark"}
              onClick={() => onThemeChange("dark")}
              className={`sc5-focus-ring flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                theme === "dark"
                  ? "bg-[var(--sc5-surface)] text-[var(--sc5-text)] shadow-xs"
                  : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
              }`}
            >
              <Moon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.themeDark}</span>
            </button>
          </div>
        </div>

        {/* Real opt-in fictional data controls */}
        <div className="space-y-2 border-t border-[var(--sc5-border)] pt-4">
          <p className="px-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
            Dados fictícios
          </p>
          {!fixtureLoaded ? (
            <button
              type="button"
              onClick={onLoadFixture}
              className="sc5-focus-ring flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sc5-accent)] px-3 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)]"
            >
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.loadFixture}</span>
            </button>
          ) : (
            <div className="space-y-1.5">
              {hasUndoableMove ? (
                <button
                  type="button"
                  onClick={onResetFixture}
                  className="sc5-focus-ring flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.controls.resetFixture}</span>
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClearFixture}
                className="sc5-focus-ring flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sc5-border)] px-3 py-2 text-left text-xs font-medium text-[var(--sc5-text-muted)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.clearFixture}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Honest local-memory status footer */}
      <div className="mt-6 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#2f8f5b]"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[var(--sc5-text)]">
            {copy.storage.title}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--sc5-text-muted)]">
          {copy.storage.subtitle}
        </p>
      </div>
    </aside>
  );
}
