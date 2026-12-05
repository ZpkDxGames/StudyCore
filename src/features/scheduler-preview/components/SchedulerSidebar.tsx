"use client";

import {
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  Database,
  RotateCcw,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { DailyWorkSection, SchedulerTheme } from "../types";
import { SchedulerThemeControl } from "./SchedulerThemeControl";

export interface SchedulerSidebarProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly fixtureLoaded: boolean;
  readonly hasUndoableMove: boolean;
  readonly canResetFixture?: boolean;
  readonly resetLabel?: string;
  readonly activeSection?: DailyWorkSection;
  readonly pendingAssignmentsCount?: number;
  readonly upcomingRemindersCount?: number;
  readonly activeSubjectsCount?: number;
  readonly desktopBreakpoint?: "lg" | "xl";
  readonly onThemeChange: (theme: SchedulerTheme) => void;
  readonly onLoadFixture: () => void;
  readonly onResetFixture: () => void;
  readonly onClearFixture: () => void;
  readonly onFocusSchedule: () => void;
  readonly onSectionChange?: (section: DailyWorkSection) => void;
}

function StudyCoreGridLogo() {
  return (
    <span
      className="sc5-btn-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--sc5-accent)] text-[var(--sc5-accent-ink)]"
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
  canResetFixture = false,
  resetLabel,
  activeSection = "plan",
  pendingAssignmentsCount = 0,
  upcomingRemindersCount = 0,
  activeSubjectsCount = 0,
  desktopBreakpoint = "lg",
  onThemeChange,
  onLoadFixture,
  onResetFixture,
  onClearFixture,
  onFocusSchedule,
  onSectionChange,
}: SchedulerSidebarProps) {
  const responsiveClass =
    desktopBreakpoint === "xl"
      ? "hidden w-[216px] shrink-0 flex-col justify-between rounded-2xl p-4 xl:flex min-[1400px]:w-[232px]"
      : "hidden w-[216px] shrink-0 flex-col justify-between rounded-2xl p-4 lg:flex xl:w-[232px]";

  const navItemClass = (isActive: boolean) =>
    isActive
      ? "sc5-focus-ring sc5-press sc5-raised-pill flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-3 py-2 text-left text-sm font-semibold text-[var(--sc5-accent-soft-ink)] transition-colors"
      : "sc5-focus-ring sc5-press flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-sm font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]";

  const showResetButton = hasUndoableMove || canResetFixture;

  return (
    <aside
      aria-label="Navegação e controles da prévia"
      className={`sc5-chrome ${responsiveClass}`}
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
          {onSectionChange ? (
            <>
              <button
                type="button"
                data-sc5-nav-section="plan"
                aria-current={activeSection === "plan" ? "page" : undefined}
                onClick={() => {
                  if (activeSection === "plan") {
                    onFocusSchedule();
                  } else {
                    onSectionChange("plan");
                  }
                }}
                className={navItemClass(activeSection === "plan")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "plan"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <Calendar
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navPlan}</span>
                </span>
              </button>

              <button
                type="button"
                data-sc5-nav-section="assignments"
                aria-current={
                  activeSection === "assignments" ? "page" : undefined
                }
                onClick={() => onSectionChange("assignments")}
                className={navItemClass(activeSection === "assignments")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "assignments"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <CheckSquare
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-sage-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navAssignments}</span>
                </span>
                {fixtureLoaded && pendingAssignmentsCount > 0 ? (
                  <span
                    data-sc5-nav-badge="assignments"
                    className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-text)]"
                  >
                    {pendingAssignmentsCount}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                data-sc5-nav-section="assessments"
                aria-current={
                  activeSection === "assessments" ? "page" : undefined
                }
                onClick={() => onSectionChange("assessments")}
                className={navItemClass(activeSection === "assessments")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "assessments"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <Bell
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-violet-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navAssessments}</span>
                </span>
                {fixtureLoaded && upcomingRemindersCount > 0 ? (
                  <span
                    data-sc5-nav-badge="assessments"
                    className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-text)]"
                  >
                    {upcomingRemindersCount}
                  </span>
                ) : null}
              </button>

              <p className="border-t border-[var(--sc5-border)] px-2.5 pt-3 text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                {copy.brand.academicToolsLabel}
              </p>

              <button
                type="button"
                data-sc5-nav-section="subjects"
                aria-current={
                  activeSection === "subjects" ? "page" : undefined
                }
                onClick={() => onSectionChange("subjects")}
                className={navItemClass(activeSection === "subjects")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "subjects"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <BookOpen
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navSubjects}</span>
                </span>
                {fixtureLoaded && activeSubjectsCount > 0 ? (
                  <span
                    data-sc5-nav-badge="subjects"
                    className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-text)]"
                  >
                    {activeSubjectsCount}
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                data-sc5-nav-section="study"
                aria-current={activeSection === "study" ? "page" : undefined}
                onClick={() => onSectionChange("study")}
                className={navItemClass(activeSection === "study")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "study"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <Clock
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-sky-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navStudy}</span>
                </span>
              </button>

              <button
                type="button"
                data-sc5-nav-section="performance"
                aria-current={
                  activeSection === "performance" ? "page" : undefined
                }
                onClick={() => onSectionChange("performance")}
                className={navItemClass(activeSection === "performance")}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`h-4 w-1 shrink-0 rounded-full ${
                      activeSection === "performance"
                        ? "bg-[var(--sc5-accent)]"
                        : "bg-transparent"
                    }`}
                    aria-hidden="true"
                  />
                  <BarChart3
                    className="h-4 w-4 shrink-0"
                    style={{ color: "var(--sc5-kpi-amber-accent)" }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{copy.brand.navPerformance}</span>
                </span>
              </button>
            </>
          ) : (
            <button
              type="button"
              aria-current="page"
              onClick={onFocusSchedule}
              className="sc5-focus-ring sc5-press sc5-raised-pill flex min-h-11 w-full items-center gap-2.5 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-3 py-2 text-left text-sm font-semibold text-[var(--sc5-accent-soft-ink)] transition-colors"
            >
              <span
                className="h-4 w-1 shrink-0 rounded-full bg-[var(--sc5-accent)]"
                aria-hidden="true"
              />
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{copy.brand.navPlan}</span>
            </button>
          )}

          <Link
            href="/"
            className="sc5-focus-ring sc5-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.brand.backToLegacy}</span>
          </Link>
        </nav>

        {/* Real three-choice ephemeral theme switcher */}
        <div className="space-y-2 border-t border-[var(--sc5-border)] pt-4">
          <p className="px-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
            {copy.controls.themeLabel}
          </p>
          <SchedulerThemeControl
            copy={copy}
            theme={theme}
            variant="sidebar"
            onThemeChange={onThemeChange}
          />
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
              className="sc5-focus-ring sc5-press sc5-btn-primary flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sc5-accent)] px-3 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)]"
            >
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.loadFixture}</span>
            </button>
          ) : (
            <div className="space-y-1.5">
              {showResetButton ? (
                <button
                  type="button"
                  onClick={onResetFixture}
                  className="sc5-focus-ring sc5-press flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)]"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{resetLabel ?? copy.controls.resetFixture}</span>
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
