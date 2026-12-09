"use client";

import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  Clock,
  Database,
  FileCheck2,
  LayoutDashboard,
  RotateCcw,
  Settings,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { SchedulerThemeControl } from "../components/SchedulerThemeControl";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { SchedulerTheme } from "../types";

export type LocalPreviewSection =
  | "plan"
  | "dashboard"
  | "calendar"
  | "subjects"
  | "assignments"
  | "assessments"
  | "study"
  | "performance"
  | "settings";

export interface LocalPreviewSidebarProps {
  readonly copy: SchedulerCopy;
  readonly theme: SchedulerTheme;
  readonly busy?: boolean;
  readonly activeSection: LocalPreviewSection;
  readonly currentRevision: number;
  readonly fixtureLoaded: boolean;
  readonly isProduction?: boolean;
  readonly hasPersistedData: boolean;
  readonly hasUndoableMove: boolean;
  readonly hasPendingImportPlan: boolean;
  readonly activeSubjectsCount: number;
  readonly pendingAssignmentsCount: number;
  readonly assessmentsCount: number;
  readonly studySessionsCount: number;
  readonly legacyHomeHref?: "/" | "/legado";
  readonly onSelectSection: (section: LocalPreviewSection) => void;
  readonly onFocusMain: () => void;
  readonly onThemeChange: (theme: SchedulerTheme) => void;
  readonly onLoadFixture: () => void;
  readonly onResetFixture: () => void;
  readonly onClearFixture: (triggerEl?: HTMLElement | null) => void;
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

/**
 * Local-only desktop sidebar for /scheduler-preview/local.
 * Kept strictly separate from the public beta SchedulerSidebar so public
 * /scheduler-preview navigation remains untouched.
 */
export function LocalPreviewSidebar({
  copy,
  theme,
  busy = false,
  activeSection,
  currentRevision,
  fixtureLoaded,
  isProduction = false,
  hasPersistedData,
  hasUndoableMove,
  hasPendingImportPlan,
  activeSubjectsCount,
  pendingAssignmentsCount,
  assessmentsCount,
  studySessionsCount,
  legacyHomeHref = "/",
  onSelectSection,
  onFocusMain,
  onThemeChange,
  onLoadFixture,
  onResetFixture,
  onClearFixture,
}: LocalPreviewSidebarProps) {
  const navItemClass = (isActive: boolean) =>
    isActive
      ? "sc5-focus-ring sc5-press sc5-raised-pill flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-3 py-2 text-left text-sm font-semibold text-[var(--sc5-accent-soft-ink)] transition-colors"
      : "sc5-focus-ring sc5-press flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2 text-left text-sm font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]";

  return (
    <aside
      aria-label={isProduction ? "Navegação e controles do StudyCore" : "Navegação e controles da prévia"}
      className="sc5-chrome hidden w-[216px] shrink-0 flex-col justify-between rounded-2xl p-4 lg:flex xl:w-[232px]"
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
              {isProduction ? "5.0 · ORGANIZAÇÃO ACADÊMICA" : "PRÉVIA IDB · LOCAL"}
            </p>
          </div>
        </div>

        {/* Local persistent sections (Planejar, Disciplinas, Atividades & Configurações) */}
        <nav aria-label={isProduction ? "Seções do StudyCore" : "Seções da prévia local"} className="space-y-1.5">
          <p className="px-2.5 text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
            {copy.brand.sectionLabel}
          </p>

          <button
            type="button"
            data-sc5-idb-nav-section="plan"
            aria-current={activeSection === "plan" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "plan") {
                onFocusMain();
              } else {
                onSelectSection("plan");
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
            data-sc5-idb-nav-section="dashboard"
            aria-current={activeSection === "dashboard" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "dashboard") {
                onFocusMain();
              } else {
                onSelectSection("dashboard");
              }
            }}
            className={navItemClass(activeSection === "dashboard")}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-4 w-1 shrink-0 rounded-full ${
                  activeSection === "dashboard"
                    ? "bg-[var(--sc5-accent)]"
                    : "bg-transparent"
                }`}
                aria-hidden="true"
              />
              <LayoutDashboard
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Dashboard</span>
            </span>
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="calendar"
            aria-current={activeSection === "calendar" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "calendar") {
                onFocusMain();
              } else {
                onSelectSection("calendar");
              }
            }}
            className={navItemClass(activeSection === "calendar")}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-4 w-1 shrink-0 rounded-full ${
                  activeSection === "calendar"
                    ? "bg-[var(--sc5-accent)]"
                    : "bg-transparent"
                }`}
                aria-hidden="true"
              />
              <CalendarDays
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--sc5-kpi-violet-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Calendário</span>
            </span>
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="subjects"
            aria-current={activeSection === "subjects" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "subjects") {
                onFocusMain();
              } else {
                onSelectSection("subjects");
              }
            }}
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
                style={{ color: "var(--sc5-kpi-sky-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Disciplinas</span>
            </span>
            {activeSubjectsCount > 0 ? (
              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {activeSubjectsCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="assignments"
            aria-current={activeSection === "assignments" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "assignments") {
                onFocusMain();
              } else {
                onSelectSection("assignments");
              }
            }}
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
                style={{ color: "var(--sc5-kpi-amber-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Atividades</span>
            </span>
            {pendingAssignmentsCount > 0 ? (
              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {pendingAssignmentsCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="assessments"
            aria-current={activeSection === "assessments" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "assessments") {
                onFocusMain();
              } else {
                onSelectSection("assessments");
              }
            }}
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
              <FileCheck2
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--sc5-kpi-violet-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Avaliações</span>
            </span>
            {assessmentsCount > 0 ? (
              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {assessmentsCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="study"
            aria-current={activeSection === "study" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "study") {
                onFocusMain();
              } else {
                onSelectSection("study");
              }
            }}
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
              <span className="truncate">Estudos</span>
            </span>
            {studySessionsCount > 0 ? (
              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text-muted)]">
                {studySessionsCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="performance"
            aria-current={activeSection === "performance" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "performance") {
                onFocusMain();
              } else {
                onSelectSection("performance");
              }
            }}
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
                style={{ color: "var(--sc5-kpi-indigo-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Desempenho</span>
            </span>
          </button>

          <button
            type="button"
            data-sc5-idb-nav-section="settings"
            aria-current={activeSection === "settings" ? "page" : undefined}
            onClick={() => {
              if (activeSection === "settings") {
                onFocusMain();
              } else {
                onSelectSection("settings");
              }
            }}
            className={navItemClass(activeSection === "settings")}
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-4 w-1 shrink-0 rounded-full ${
                  activeSection === "settings"
                    ? "bg-[var(--sc5-accent)]"
                    : "bg-transparent"
                }`}
                aria-hidden="true"
              />
              <Settings
                className="h-4 w-4 shrink-0"
                style={{ color: "var(--sc5-kpi-sage-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">Configurações</span>
            </span>
            {hasPendingImportPlan ? (
              <span
                aria-label="Importação pendente de confirmação"
                className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-bold text-[var(--sc5-text)]"
              >
                1
              </span>
            ) : null}
          </button>

          {!isProduction ? <Link
            href={legacyHomeHref}
            data-sc5-idb-back-to-legacy="sidebar"
            className="sc5-focus-ring sc5-press flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{copy.brand.backToLegacy}</span>
          </Link> : null}
        </nav>

        {/* Session-only theme switcher (does not alter schema or persistence) */}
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

        {/* Opt-in fictional data controls */}
        {!isProduction ? <div className="space-y-2 border-t border-[var(--sc5-border)] pt-4">
          <p className="px-2 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
            Dados fictícios
          </p>
          {!fixtureLoaded ? (
            <button
              type="button"
              disabled={busy}
              onClick={onLoadFixture}
              className="sc5-focus-ring sc5-press sc5-btn-primary flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--sc5-accent)] px-3 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{copy.controls.loadFixture}</span>
            </button>
          ) : null}
          {fixtureLoaded || hasPersistedData ? (
            <div className="space-y-1.5">
              {fixtureLoaded && hasUndoableMove ? (
                <button
                  type="button"
                  disabled={busy}
                  data-sc5-idb-reset-conflict="sidebar"
                  onClick={onResetFixture}
                  className="sc5-focus-ring sc5-press flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2 text-left text-xs font-semibold text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.controls.resetFixture}</span>
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={(event) => onClearFixture(event.currentTarget)}
                className="sc5-focus-ring flex min-h-11 w-full items-center gap-2 rounded-xl border border-[var(--sc5-border)] px-3 py-2 text-left text-xs font-medium text-[var(--sc5-text-muted)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.controls.clearFixture}</span>
              </button>
            </div>
          ) : null}
        </div> : null}
      </div>

      {/* Honest isolated IndexedDB status footer */}
      <div className="mt-6 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="h-2 w-2 shrink-0 rounded-full bg-[#2f8f5b]"
            aria-hidden="true"
          />
          <span className="text-xs font-semibold text-[var(--sc5-text)]">
            {isProduction ? "Armazenamento neste navegador" : "IndexedDB isolado"}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] leading-snug text-[var(--sc5-text-muted)]">
          Revisão #{currentRevision}
          {isProduction ? null : " · sem studycore:v1"}
        </p>
      </div>
    </aside>
  );
}
