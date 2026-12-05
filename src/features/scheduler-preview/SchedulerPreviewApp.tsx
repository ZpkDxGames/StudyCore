"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ConflictInspectorContent } from "./components/ConflictInspectorContent";
import { MobileInspectorSheet } from "./components/MobileInspectorSheet";
import { SchedulerSidebar } from "./components/SchedulerSidebar";
import { SchedulerThemeControl } from "./components/SchedulerThemeControl";
import { WeekClockGrid } from "./components/WeekClockGrid";
import { WeekFocusView } from "./components/WeekFocusView";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  findConflictsForOccurrence,
  getDayTotalScheduledMinutes,
  proposeSafeRescheduleSlot,
} from "./engine/conflicts";
import { FIXTURE_SEMESTER_START_MONDAY } from "./engine/fixture";
import {
  createInitialSchedulerState,
  schedulerPreviewReducer,
} from "./engine/reducer";
import {
  formatAccessibleDayLabel,
  formatDurationCompact,
  formatInspectorDateChip,
  formatTimeRange24h,
  formatWeekRangeHeading,
  getMondayOfWeek,
  getSemesterWeekNumber,
  getWeekDates,
  parseCivilDateParts,
} from "./engine/time";
import { PT_BR_COPY } from "./i18n/pt-BR";
import "./scheduler-preview.css";
import type {
  CivilDate,
  SchedulerPreviewAction,
  SchedulerPreviewState,
  SchedulerTheme,
  SlotProposal,
  TimedOccurrence,
} from "./types";

const DESKTOP_MEDIA_QUERY = "(min-width: 1280px)";

function previewReducer(
  current: SchedulerPreviewState,
  action: SchedulerPreviewAction,
): SchedulerPreviewState {
  return schedulerPreviewReducer(current, action, PT_BR_COPY);
}

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot(): boolean {
  return true;
}

export interface SchedulerPreviewAppProps {
  /** Optional initial state override for isolated unit/integration tests. */
  readonly defaultFixtureLoaded?: boolean;
  readonly defaultTheme?: SchedulerTheme;
}

export function SchedulerPreviewApp({
  defaultFixtureLoaded = false,
  defaultTheme = "light",
}: SchedulerPreviewAppProps) {
  const copy = PT_BR_COPY;
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  const [state, dispatch] = useReducer(
    previewReducer,
    { fixtureLoaded: defaultFixtureLoaded, theme: defaultTheme },
    createInitialSchedulerState,
  );

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [sheetTriggerEl, setSheetTriggerEl] = useState<HTMLElement | null>(null);

  const scheduleMainRef = useRef<HTMLElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const undoButtonRef = useRef<HTMLButtonElement | null>(null);
  const bannerUndoButtonRef = useRef<HTMLButtonElement | null>(null);

  const weekDates = useMemo(
    () => getWeekDates(state.selectedDate),
    [state.selectedDate],
  );
  const weekMonday = weekDates[0] ?? getMondayOfWeek(state.selectedDate);
  const weekHeading = useMemo(
    () => formatWeekRangeHeading(weekDates, copy),
    [weekDates, copy],
  );
  const semesterWeekNumber = useMemo(
    () => getSemesterWeekNumber(weekMonday, FIXTURE_SEMESTER_START_MONDAY),
    [weekMonday],
  );
  const yearLabel = parseCivilDateParts(weekMonday).year;
  const selectedDayLabel = useMemo(
    () => formatAccessibleDayLabel(state.selectedDate, copy),
    [state.selectedDate, copy],
  );

  const weekSummary = useMemo(() => {
    let totalMinutes = 0;
    let totalConflicts = 0;
    let firstConflict: {
      readonly date: CivilDate;
      readonly occurrenceId: string;
      readonly overlapStartMinutes: number;
      readonly overlapEndMinutes: number;
    } | null = null;

    for (const date of weekDates) {
      const daySchedule = expandScheduleForDate(state.items, date);
      totalMinutes += getDayTotalScheduledMinutes(daySchedule.timed);
      const conflicts = detectConflictsForDay(daySchedule.timed);
      totalConflicts += conflicts.length;
      if (!firstConflict && conflicts[0]) {
        const conflict = conflicts[0];
        firstConflict = {
          date,
          occurrenceId: conflict.fixedOccurrenceId ?? conflict.firstOccurrenceId,
          overlapStartMinutes: conflict.overlapStartMinutes,
          overlapEndMinutes: conflict.overlapEndMinutes,
        };
      }
    }

    return { totalMinutes, totalConflicts, firstConflict };
  }, [weekDates, state.items]);

  const selectedDaySchedule = useMemo(
    () => expandScheduleForDate(state.items, state.selectedDate),
    [state.items, state.selectedDate],
  );

  const selectedDayConflicts = useMemo(
    () => detectConflictsForDay(selectedDaySchedule.timed),
    [selectedDaySchedule.timed],
  );

  const selectedOccurrence: TimedOccurrence | null = useMemo(() => {
    if (!state.selectedOccurrenceId) {
      return null;
    }
    return (
      selectedDaySchedule.timed.find(
        (occ) => occ.occurrenceId === state.selectedOccurrenceId,
      ) ?? null
    );
  }, [selectedDaySchedule.timed, state.selectedOccurrenceId]);

  const occurrenceConflict = useMemo(() => {
    if (!selectedOccurrence) {
      return null;
    }
    return (
      findConflictsForOccurrence(
        selectedOccurrence.occurrenceId,
        selectedDayConflicts,
      )[0] ?? null
    );
  }, [selectedOccurrence, selectedDayConflicts]);

  const conflictCounterpart: TimedOccurrence | null = useMemo(() => {
    if (!occurrenceConflict || !selectedOccurrence) {
      return null;
    }
    const otherId =
      occurrenceConflict.firstOccurrenceId === selectedOccurrence.occurrenceId
        ? occurrenceConflict.secondOccurrenceId
        : occurrenceConflict.firstOccurrenceId;
    return (
      selectedDaySchedule.timed.find((occ) => occ.occurrenceId === otherId) ??
      null
    );
  }, [occurrenceConflict, selectedOccurrence, selectedDaySchedule.timed]);

  const activeProposal: SlotProposal | null = useMemo(() => {
    if (!occurrenceConflict) {
      return null;
    }
    return proposeSafeRescheduleSlot(
      occurrenceConflict,
      selectedDaySchedule.timed,
    );
  }, [occurrenceConflict, selectedDaySchedule.timed]);

  const handleSelectDate = useCallback((date: CivilDate) => {
    dispatch({ type: "SELECT_DATE", date });
  }, []);

  const handleSelectOccurrence = useCallback(
    (occurrence: TimedOccurrence, triggerEl: HTMLButtonElement | null) => {
      dispatch({
        type: "SELECT_OCCURRENCE",
        occurrenceId: occurrence.occurrenceId,
        date: occurrence.date,
      });
      if (!isDesktop) {
        setSheetTriggerEl(triggerEl);
        setMobileSheetOpen(true);
      }
    },
    [isDesktop],
  );

  const handleJumpToWeekConflict = useCallback(
    (triggerEl: HTMLButtonElement | null) => {
      const target = weekSummary.firstConflict;
      if (!target) {
        return;
      }
      dispatch({
        type: "SELECT_OCCURRENCE",
        occurrenceId: target.occurrenceId,
        date: target.date,
      });
      if (!isDesktop) {
        setSheetTriggerEl(triggerEl);
        setMobileSheetOpen(true);
      } else if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => {
          if (confirmButtonRef.current?.isConnected) {
            confirmButtonRef.current.focus();
          }
        });
      }
    },
    [weekSummary.firstConflict, isDesktop],
  );

  const handleConfirmReschedule = useCallback((proposal: SlotProposal) => {
    dispatch({
      type: "CONFIRM_RESCHEDULE",
      itemId: proposal.targetItemId,
      proposedStartMinutes: proposal.proposedStartMinutes,
      proposedEndMinutes: proposal.proposedEndMinutes,
    });
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        if (undoButtonRef.current?.isConnected) {
          undoButtonRef.current.focus();
        } else if (bannerUndoButtonRef.current?.isConnected) {
          bannerUndoButtonRef.current.focus();
        }
      });
    }
  }, []);

  const handleUndoReschedule = useCallback(() => {
    dispatch({ type: "UNDO_RESCHEDULE" });
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        if (confirmButtonRef.current?.isConnected) {
          confirmButtonRef.current.focus();
        } else {
          scheduleMainRef.current?.focus();
        }
      });
    }
  }, []);

  const handleFocusSchedule = useCallback(() => {
    scheduleMainRef.current?.focus();
  }, []);

  const effectiveSheetOpen = !isDesktop && mobileSheetOpen;

  const baseInspectorProps = {
    copy,
    fixtureLoaded: state.fixtureLoaded,
    selectedDate: state.selectedDate,
    dayTimedCount: selectedDaySchedule.timed.length,
    selectedOccurrence,
    occurrenceConflict,
    conflictCounterpart,
    proposal: activeProposal,
    lastReschedule: state.lastReschedule,
    onLoadFixture: () => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" }),
    onConfirmReschedule: handleConfirmReschedule,
    onUndoReschedule: handleUndoReschedule,
  };

  return (
    <div
      className="sc5-root min-h-screen w-full overflow-x-clip"
      data-sc5-theme={state.theme}
    >
      {/* Skip link */}
      <a
        href="#sc5-main-schedule"
        className="sc5-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--sc5-accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--sc5-accent-ink)]"
      >
        {copy.controls.skipToSchedule}
      </a>

      {/* Polite status live region for schedule changes, navigation, move, and undo */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-sc5-live-seq={state.announcementSequence}
        className="sr-only"
      >
        {state.liveAnnouncement}
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 xl:flex-row xl:gap-4 xl:p-4 min-[1400px]:gap-5 min-[1400px]:p-5">
        {/* Desktop Study A floating inset sidebar (CSS-driven responsive visibility at >=1280px) */}
        <SchedulerSidebar
          copy={copy}
          theme={state.theme}
          fixtureLoaded={state.fixtureLoaded}
          hasUndoableMove={state.lastReschedule !== null}
          desktopBreakpoint="xl"
          onThemeChange={(theme) => dispatch({ type: "SET_THEME", theme })}
          onLoadFixture={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
          onResetFixture={() => dispatch({ type: "RESET_FIXTURE" })}
          onClearFixture={() => {
            setMobileSheetOpen(false);
            dispatch({ type: "CLEAR_FIXTURE" });
          }}
          onFocusSchedule={handleFocusSchedule}
        />

        {/* Primary workspace column */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          {/* Compact mobile/tablet/intermediate utility bar (<1280px) — CSS-hidden on xl+ to prevent SSR/hydration swap */}
          <div
            data-sc5-compact-bar
            className="sc5-chrome flex flex-col gap-2.5 rounded-2xl px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between xl:hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href="/"
                  aria-label={copy.brand.backToLegacy}
                  className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold tracking-tight text-[var(--sc5-text)]">
                    {copy.brand.name}
                  </p>
                  <p className="truncate text-[10px] font-semibold tracking-[0.06em] text-[var(--sc5-text-muted)]">
                    {copy.brand.subtitle}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:hidden">
                {state.fixtureLoaded ? (
                  <>
                    {state.lastReschedule ? (
                      <button
                        type="button"
                        onClick={() => dispatch({ type: "RESET_FIXTURE" })}
                        aria-label={copy.controls.resetFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetOpen(false);
                        dispatch({ type: "CLEAR_FIXTURE" });
                      }}
                      aria-label={copy.controls.clearFixture}
                      className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--sc5-accent)] px-3 text-xs font-semibold text-[var(--sc5-accent-ink)]"
                  >
                    <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Fictícios</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="w-full sm:w-auto sm:min-w-[236px]">
                <SchedulerThemeControl
                  copy={copy}
                  theme={state.theme}
                  variant="compact"
                  onThemeChange={(theme) => dispatch({ type: "SET_THEME", theme })}
                />
              </div>

              <div className="hidden items-center gap-1.5 sm:flex">
                {state.fixtureLoaded ? (
                  <>
                    {state.lastReschedule ? (
                      <button
                        type="button"
                        onClick={() => dispatch({ type: "RESET_FIXTURE" })}
                        aria-label={copy.controls.resetFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileSheetOpen(false);
                        dispatch({ type: "CLEAR_FIXTURE" });
                      }}
                      aria-label={copy.controls.clearFixture}
                      className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--sc5-accent)] px-3 text-xs font-semibold text-[var(--sc5-accent-ink)]"
                  >
                    <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Fictícios</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Header: restrained typography, anchored day/week context, and real controls */}
          <header className="flex flex-col gap-3 px-0.5 pt-0.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                    {state.viewMode === "day" ? (
                      copy.brand.breadcrumbDay
                    ) : (
                      <>
                        <span className="hidden xl:inline">
                          {copy.brand.breadcrumbWeek}
                        </span>
                        <span className="xl:hidden">
                          {copy.brand.breadcrumbDay}
                        </span>
                      </>
                    )}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                    <Database className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]" aria-hidden="true" />
                    <span>{copy.grid.demoBannerBadge}</span>
                  </span>
                </div>

                <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                  {weekHeading}
                </h1>

                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                  <span className="font-semibold text-[var(--sc5-text-secondary)]">
                    {copy.grid.selectedDayPrefix}: {selectedDayLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {yearLabel}
                    {semesterWeekNumber !== null
                      ? ` · Semana ${semesterWeekNumber} do semestre`
                      : " · Fora do período letivo"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{copy.grid.timezoneLabel}</span>
                </p>
              </div>

              {/* Grouped date and view controls (only real functional controls) */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Navegação de semana"
                  className="sc5-control-group inline-flex items-center rounded-full p-1"
                >
                  <button
                    type="button"
                    aria-label={copy.controls.prevWeek}
                    onClick={() =>
                      dispatch({ type: "NAVIGATE_WEEK", deltaWeeks: -1 })
                    }
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "JUMP_TO_TODAY" })}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3.5 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                  >
                    {copy.controls.today}
                  </button>
                  <button
                    type="button"
                    aria-label={copy.controls.nextWeek}
                    onClick={() =>
                      dispatch({ type: "NAVIGATE_WEEK", deltaWeeks: 1 })
                    }
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Modo de visualização"
                  className="sc5-control-group hidden items-center rounded-full p-1 xl:inline-flex"
                >
                  <button
                    type="button"
                    aria-pressed={state.viewMode === "day"}
                    onClick={() =>
                      dispatch({ type: "SET_VIEW_MODE", viewMode: "day" })
                    }
                    className={`sc5-focus-ring sc5-press inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      state.viewMode === "day"
                        ? "sc5-raised-pill bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                        : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                    }`}
                  >
                    {copy.controls.viewDay}
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.viewMode === "week"}
                    onClick={() =>
                      dispatch({ type: "SET_VIEW_MODE", viewMode: "week" })
                    }
                    className={`sc5-focus-ring sc5-press inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      state.viewMode === "week"
                        ? "sc5-raised-pill bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                        : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                    }`}
                  >
                    {copy.controls.viewWeek}
                  </button>
                </div>
              </div>
            </div>

            {/* Single stable operational status & confirmation slot (prevents vertical layout shift on move/undo) */}
            {!state.fixtureLoaded ? (
              <div
                data-sc5-week-status="empty"
                className="flex min-h-[54px] flex-col gap-2.5 rounded-2xl border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <p className="text-xs font-medium text-[var(--sc5-text-secondary)]">
                  {copy.storage.fictionalCaption}
                </p>
                <button
                  type="button"
                  onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                  className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] xl:min-h-9"
                >
                  <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.controls.loadFixture}</span>
                </button>
              </div>
            ) : weekSummary.totalConflicts > 0 && weekSummary.firstConflict ? (
              <div
                data-sc5-week-status="conflict"
                className="flex min-h-[54px] flex-col gap-2.5 rounded-2xl border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-conflict-heading)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {weekSummary.totalConflicts === 1
                        ? copy.grid.conflictSingular
                        : `${weekSummary.totalConflicts} ${copy.grid.conflictPlural}`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--sc5-conflict-ink)] opacity-60">
                    ·
                  </span>
                  <span className="font-medium tabular-nums text-[var(--sc5-conflict-ink)]">
                    {formatInspectorDateChip(weekSummary.firstConflict.date, copy)} ·{" "}
                    {formatTimeRange24h(
                      weekSummary.firstConflict.overlapStartMinutes,
                      weekSummary.firstConflict.overlapEndMinutes,
                    )}
                  </span>
                  <span aria-hidden="true" className="hidden text-[var(--sc5-conflict-ink)] opacity-60 sm:inline">
                    ·
                  </span>
                  <span className="hidden items-center gap-1 font-medium tabular-nums text-[var(--sc5-conflict-ink)] sm:inline-flex">
                    <Clock className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    <span>
                      {formatDurationCompact(weekSummary.totalMinutes)}{" "}
                      {copy.grid.weekPlannedHoursSuffix}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {state.lastReschedule ? (
                    <button
                      ref={bannerUndoButtonRef}
                      type="button"
                      onClick={handleUndoReschedule}
                      className="sc5-focus-ring sc5-press sc5-raised-pill inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                    >
                      <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{copy.inspector.undoMoveAction}</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    data-sc5-header-conflict-action
                    onClick={(event) => handleJumpToWeekConflict(event.currentTarget)}
                    className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-xs font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] xl:min-h-9"
                  >
                    <span>{copy.grid.jumpToConflictAction}</span>
                  </button>
                </div>
              </div>
            ) : state.lastReschedule ? (
              <div
                role="region"
                aria-label="Confirmação de reagendamento"
                data-sc5-week-status="clear"
                className="sc5-banner-motion flex min-h-[54px] flex-col gap-2.5 rounded-2xl border border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-resolved-heading)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{copy.grid.weekZeroConflictsStatus}</span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--sc5-resolved-ink)] opacity-60">
                    ·
                  </span>
                  <span className="font-medium text-[var(--sc5-resolved-ink)]">
                    <strong>{state.lastReschedule.title}</strong> movido para{" "}
                    <span className="font-semibold tabular-nums">
                      {formatTimeRange24h(
                        state.lastReschedule.newStartMinutes,
                        state.lastReschedule.newEndMinutes,
                      )}
                    </span>
                  </span>
                </div>
                <button
                  ref={bannerUndoButtonRef}
                  type="button"
                  onClick={handleUndoReschedule}
                  className="sc5-focus-ring sc5-press sc5-raised-pill inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[var(--sc5-resolved-border)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                >
                  <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.inspector.undoMoveAction}</span>
                </button>
              </div>
            ) : (
              <div
                data-sc5-week-status="clear"
                className="flex min-h-[54px] flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-4 py-2.5 text-xs"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-resolved-heading)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.grid.weekZeroConflictsStatus}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-[var(--sc5-text-secondary)]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--sc5-text-muted)]" aria-hidden="true" />
                  <span>
                    {formatDurationCompact(weekSummary.totalMinutes)}{" "}
                    {copy.grid.weekPlannedHoursSuffix}
                  </span>
                </span>
              </div>
            )}
          </header>

          {/* Main schedule area + persistent desktop right inspector (CSS-driven responsive shells at >=1280px) */}
          <main
            id="sc5-main-schedule"
            ref={scheduleMainRef}
            tabIndex={-1}
            className="flex min-w-0 flex-1 items-start gap-4 focus:outline-none min-[1400px]:gap-5"
          >
            {state.viewMode === "week" ? (
              <>
                <div
                  data-sc5-desktop-week-shell
                  className="hidden min-w-0 flex-1 xl:flex"
                >
                  <WeekClockGrid
                    copy={copy}
                    fixtureLoaded={state.fixtureLoaded}
                    weekDates={weekDates}
                    items={state.items}
                    selectedDate={state.selectedDate}
                    selectedOccurrenceId={state.selectedOccurrenceId}
                    highlightedItemId={state.highlightedItemId}
                    highlightKind={state.highlightKind}
                    highlightSequence={state.highlightSequence}
                    navDirection={state.navDirection}
                    navSequence={state.navSequence}
                    onSelectDate={handleSelectDate}
                    onSelectOccurrence={handleSelectOccurrence}
                    onLoadFixture={() =>
                      dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                    }
                  />
                </div>
                <div
                  data-sc5-compact-agenda-shell
                  className="flex min-w-0 flex-1 xl:hidden"
                >
                  <WeekFocusView
                    copy={copy}
                    fixtureLoaded={state.fixtureLoaded}
                    weekDates={weekDates}
                    items={state.items}
                    selectedDate={state.selectedDate}
                    selectedOccurrenceId={state.selectedOccurrenceId}
                    highlightedItemId={state.highlightedItemId}
                    highlightKind={state.highlightKind}
                    highlightSequence={state.highlightSequence}
                    navDirection={state.navDirection}
                    navSequence={state.navSequence}
                    onSelectDate={handleSelectDate}
                    onInspectOccurrence={handleSelectOccurrence}
                    onQuickMoveProposal={handleConfirmReschedule}
                    onLoadFixture={() =>
                      dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                    }
                  />
                </div>
              </>
            ) : (
              <div className="flex min-w-0 flex-1">
                <WeekFocusView
                  copy={copy}
                  fixtureLoaded={state.fixtureLoaded}
                  weekDates={weekDates}
                  items={state.items}
                  selectedDate={state.selectedDate}
                  selectedOccurrenceId={state.selectedOccurrenceId}
                  highlightedItemId={state.highlightedItemId}
                  highlightKind={state.highlightKind}
                  highlightSequence={state.highlightSequence}
                  navDirection={state.navDirection}
                  navSequence={state.navSequence}
                  onSelectDate={handleSelectDate}
                  onInspectOccurrence={handleSelectOccurrence}
                  onQuickMoveProposal={handleConfirmReschedule}
                  onLoadFixture={() =>
                    dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                  }
                />
              </div>
            )}

            {/* Desktop Study A persistent right inspector (CSS-hidden below xl so SSR/hydration match; 324px at 1440+) */}
            <aside
              aria-label="Detalhes do compromisso e resolução de conflitos"
              className="sc5-panel hidden w-[292px] shrink-0 rounded-2xl p-5 xl:block min-[1400px]:w-[324px]"
            >
              <ConflictInspectorContent
                {...baseInspectorProps}
                confirmButtonRef={isDesktop ? confirmButtonRef : undefined}
                undoButtonRef={isDesktop ? undoButtonRef : undefined}
                showCloseButton={state.selectedOccurrenceId !== null}
                onClose={() => dispatch({ type: "CLEAR_SELECTED_OCCURRENCE" })}
              />
            </aside>
          </main>
        </div>
      </div>

      {/* Compact & intermediate viewport (<1280px) accessible conflict & event details sheet */}
      <MobileInspectorSheet
        open={effectiveSheetOpen}
        theme={state.theme}
        desktopBreakpoint="xl"
        hasStickyFooter
        title={
          selectedOccurrence?.title ??
          (state.fixtureLoaded
            ? copy.inspector.noSelectionHeading
            : copy.inspector.optInHeading)
        }
        description={copy.inspector.sheetDescription}
        getReturnFocusTarget={() => {
          if (sheetTriggerEl?.isConnected) return sheetTriggerEl;
          const schedule = scheduleMainRef.current;
          return (
            schedule?.querySelector<HTMLButtonElement>("[data-sc5-conflict-trigger]") ??
            schedule?.querySelector<HTMLButtonElement>('[data-sc5-agenda-event][aria-pressed="true"]') ??
            schedule
          );
        }}
        onOpenChange={setMobileSheetOpen}
      >
        <ConflictInspectorContent
          {...baseInspectorProps}
          stickyActionFooter
          confirmButtonRef={confirmButtonRef}
          undoButtonRef={undoButtonRef}
          showCloseButton
          onClose={() => setMobileSheetOpen(false)}
        />
      </MobileInspectorSheet>
    </div>
  );
}
