"use client";

import {
  AlertTriangle,
  BookOpen,
  Database,
  FileCheck2,
  Repeat,
} from "lucide-react";
import { useCallback, useEffect, useRef, type KeyboardEvent } from "react";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  getDayTotalScheduledMinutes,
  layoutDayOccurrences,
} from "../engine/conflicts";
import { FIXTURE_TODAY } from "../engine/fixture";
import {
  formatAccessibleDayLabel,
  formatDurationCompact,
  formatMinutes24h,
  formatTimeRange24h,
  getIsoWeekday,
  parseCivilDateParts,
} from "../engine/time";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type {
  CivilDate,
  NavigationDirection,
  ScheduleItem,
  TimedOccurrence,
} from "../types";
import {
  captureGridReadingAnchor,
  computeRestoredGridScroll,
  WEEK_GRID_END_HOUR,
  WEEK_GRID_HOUR_HEIGHT_PX,
  WEEK_GRID_START_HOUR,
  WEEK_GRID_START_MINUTES,
  type CalendarGridReadingAnchor,
  type DesktopSelectionSnapshot,
} from "./calendarContinuity";

const GRID_START_HOUR = WEEK_GRID_START_HOUR; // 08:00
const GRID_END_HOUR = WEEK_GRID_END_HOUR; // 18:00
const GRID_START_MINUTES = WEEK_GRID_START_MINUTES;
const GRID_TOTAL_HOURS = GRID_END_HOUR - GRID_START_HOUR;
const HOUR_HEIGHT_PX = WEEK_GRID_HOUR_HEIGHT_PX;
const GRID_HEIGHT_PX = GRID_TOTAL_HOURS * HOUR_HEIGHT_PX;
const FIXTURE_NOW_MINUTES = 12 * 60; // 12:00 reference indicator on Wed Dec 9

const HOURS = Array.from(
  { length: GRID_TOTAL_HOURS },
  (_, index) => GRID_START_HOUR + index,
);

function OccurrenceKindIcon({
  occurrence,
}: {
  readonly occurrence: TimedOccurrence;
}) {
  if (occurrence.kind === "class") {
    return (
      <Repeat
        className="h-2.5 w-2.5 shrink-0 opacity-85"
        aria-hidden="true"
      />
    );
  }
  if (occurrence.kind === "study") {
    return (
      <BookOpen
        className="h-2.5 w-2.5 shrink-0 opacity-85"
        aria-hidden="true"
      />
    );
  }
  return (
    <FileCheck2
      className="h-2.5 w-2.5 shrink-0 opacity-85"
      aria-hidden="true"
    />
  );
}

export interface WeekClockGridProps {
  readonly copy: SchedulerCopy;
  readonly fixtureLoaded: boolean;
  readonly weekDates: readonly CivilDate[];
  readonly items: readonly ScheduleItem[];
  readonly selectedDate: CivilDate;
  readonly selectedOccurrenceId: string | null;
  readonly highlightedItemId: string | null;
  readonly highlightKind?: "moved" | "undone" | null;
  readonly highlightSequence: number;
  readonly navDirection: NavigationDirection;
  readonly navSequence: number;
  readonly isVisible?: boolean;
  readonly onSelectDate: (date: CivilDate) => void;
  readonly onSelectOccurrence: (
    occurrence: TimedOccurrence,
    triggerEl: HTMLButtonElement | null,
  ) => void;
  readonly onLoadFixture: () => void;
}

export function WeekClockGrid({
  copy,
  fixtureLoaded,
  weekDates,
  items,
  selectedDate,
  selectedOccurrenceId,
  highlightedItemId,
  highlightKind = null,
  highlightSequence,
  navDirection,
  isVisible = true,
  onSelectDate,
  onSelectOccurrence,
  onLoadFixture,
}: WeekClockGridProps) {
  const days = weekDates.map((date) => {
    const expanded = expandScheduleForDate(items, date);
    const conflicts = detectConflictsForDay(expanded.timed);
    const positioned = layoutDayOccurrences(expanded.timed, conflicts);
    const totalMinutes = getDayTotalScheduledMinutes(expanded.timed);
    return {
      date,
      weekday: getIsoWeekday(date),
      dayNumber: parseCivilDateParts(date).day,
      allDay: expanded.allDay,
      conflicts,
      positioned,
      totalMinutes,
    };
  });

  const weekMonday = weekDates[0] ?? "";
  const gridBodyRef = useRef<HTMLDivElement | null>(null);
  const gridScrollRef = useRef<HTMLDivElement | null>(null);
  const prevWeekMondayRef = useRef<string>(weekMonday);
  const activeAnimRef = useRef<Animation | null>(null);
  const readingAnchorRef = useRef<CalendarGridReadingAnchor | null>(null);
  const lastDesktopSelectionRef = useRef<DesktopSelectionSnapshot | null>(
    isVisible
      ? {
          weekMonday,
          selectedDate,
          selectedOccurrenceId,
        }
      : null,
  );
  const isProgrammaticScrollRef = useRef(false);
  const wasVisibleRef = useRef(isVisible);
  const isVisibleRef = useRef(isVisible);
  const lastSizeRef = useRef<{ width: number; height: number } | null>(null);
  const pendingRestoreRafRef = useRef<number | null>(null);

  let selectedEventStartMinutes: number | null = null;
  if (selectedOccurrenceId) {
    for (const day of days) {
      const match = day.positioned.find(
        (entry) => entry.occurrence.occurrenceId === selectedOccurrenceId,
      );
      if (match) {
        selectedEventStartMinutes = match.occurrence.startMinutes;
        break;
      }
    }
  }
  const selectedDayIndex = days.findIndex((day) => day.date === selectedDate);

  const latestContextRef = useRef({
    weekMonday,
    selectedDate,
    selectedOccurrenceId,
    selectedEventStartMinutes,
    selectedDayIndex,
  });

  useEffect(() => {
    latestContextRef.current = {
      weekMonday,
      selectedDate,
      selectedOccurrenceId,
      selectedEventStartMinutes,
      selectedDayIndex,
    };
    isVisibleRef.current = isVisible;
    // Record the committed desktop selection ONLY while already settled on desktop
    // (never while compact and never prematurely during a compact -> desktop return
    // before applyRestoredScroll compares against the previous desktop visit).
    if (isVisible && wasVisibleRef.current) {
      lastDesktopSelectionRef.current = {
        weekMonday,
        selectedDate,
        selectedOccurrenceId,
      };
    }
  }, [
    weekMonday,
    selectedDate,
    selectedOccurrenceId,
    selectedEventStartMinutes,
    selectedDayIndex,
    isVisible,
  ]);

  const applyRestoredScroll = useCallback((isSurfaceReturn: boolean) => {
    const el = gridScrollRef.current;
    if (!el || !isVisibleRef.current) {
      return;
    }
    if (el.clientHeight <= 0 || el.clientWidth <= 0) {
      wasVisibleRef.current = false;
      return;
    }

    const ctx = latestContextRef.current;
    const next = computeRestoredGridScroll(
      {
        scrollTop: el.scrollTop,
        scrollLeft: el.scrollLeft,
        scrollHeight: el.scrollHeight,
        scrollWidth: el.scrollWidth,
        clientHeight: el.clientHeight,
        clientWidth: el.clientWidth,
      },
      readingAnchorRef.current,
      {
        ...ctx,
        isSurfaceReturn,
        lastDesktopSelection: lastDesktopSelectionRef.current,
      },
    );

    if (next.scrollTop !== el.scrollTop || next.scrollLeft !== el.scrollLeft) {
      isProgrammaticScrollRef.current = true;
      el.scrollTop = next.scrollTop;
      el.scrollLeft = next.scrollLeft;
      queueMicrotask(() => {
        isProgrammaticScrollRef.current = false;
      });
    }

    const refreshed = captureGridReadingAnchor(
      {
        scrollTop: el.scrollTop,
        scrollLeft: el.scrollLeft,
        scrollHeight: el.scrollHeight,
        scrollWidth: el.scrollWidth,
        clientHeight: el.clientHeight,
        clientWidth: el.clientWidth,
      },
      {
        weekMonday: ctx.weekMonday,
        selectedDate: ctx.selectedDate,
        selectedOccurrenceId: ctx.selectedOccurrenceId,
      },
    );
    if (refreshed) {
      readingAnchorRef.current = refreshed;
    }
    lastDesktopSelectionRef.current = {
      weekMonday: ctx.weekMonday,
      selectedDate: ctx.selectedDate,
      selectedOccurrenceId: ctx.selectedOccurrenceId,
    };
    wasVisibleRef.current = true;
    lastSizeRef.current = {
      width: el.clientWidth,
      height: el.clientHeight,
    };
  }, []);

  const scheduleRestore = useCallback(
    (isSurfaceReturn: boolean) => {
      if (typeof window === "undefined") {
        return;
      }
      if (pendingRestoreRafRef.current !== null) {
        window.cancelAnimationFrame(pendingRestoreRafRef.current);
      }
      pendingRestoreRafRef.current = window.requestAnimationFrame(() => {
        pendingRestoreRafRef.current = null;
        applyRestoredScroll(isSurfaceReturn);
      });
    },
    [applyRestoredScroll],
  );

  const handleGridScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current || !isVisibleRef.current) {
      return;
    }
    const el = gridScrollRef.current;
    if (!el) {
      return;
    }
    if (pendingRestoreRafRef.current !== null) {
      window.cancelAnimationFrame(pendingRestoreRafRef.current);
      pendingRestoreRafRef.current = null;
    }
    const ctx = latestContextRef.current;
    const captured = captureGridReadingAnchor(
      {
        scrollTop: el.scrollTop,
        scrollLeft: el.scrollLeft,
        scrollHeight: el.scrollHeight,
        scrollWidth: el.scrollWidth,
        clientHeight: el.clientHeight,
        clientWidth: el.clientWidth,
      },
      {
        weekMonday: ctx.weekMonday,
        selectedDate: ctx.selectedDate,
        selectedOccurrenceId: ctx.selectedOccurrenceId,
      },
    );
    if (captured) {
      readingAnchorRef.current = captured;
      lastDesktopSelectionRef.current = {
        weekMonday: ctx.weekMonday,
        selectedDate: ctx.selectedDate,
        selectedOccurrenceId: ctx.selectedOccurrenceId,
      };
      wasVisibleRef.current = true;
      lastSizeRef.current = {
        width: el.clientWidth,
        height: el.clientHeight,
      };
    }
  }, []);

  // Observe desktop grid scrollport size changes (width/height/display-none return)
  // coalesced into one rAF so rapid resizes never race or override user scrolling.
  useEffect(() => {
    const el = gridScrollRef.current;
    if (!el || typeof window === "undefined") {
      return;
    }

    if (el.clientWidth > 0 && el.clientHeight > 0 && isVisibleRef.current) {
      lastSizeRef.current = {
        width: el.clientWidth,
        height: el.clientHeight,
      };
      wasVisibleRef.current = true;
    }

    const handleMeasuredGeometry = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0 || !isVisibleRef.current) {
        if (pendingRestoreRafRef.current !== null) {
          window.cancelAnimationFrame(pendingRestoreRafRef.current);
          pendingRestoreRafRef.current = null;
        }
        wasVisibleRef.current = false;
        return;
      }

      if (!wasVisibleRef.current) {
        scheduleRestore(true);
        return;
      }

      const prev = lastSizeRef.current;
      if (
        prev === null ||
        Math.abs(width - prev.width) >= 1 ||
        Math.abs(height - prev.height) >= 1
      ) {
        lastSizeRef.current = { width, height };
        if (prev !== null) {
          scheduleRestore(false);
        }
      }
    };

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(handleMeasuredGeometry);
      observer.observe(el);
    }

    window.addEventListener("resize", handleMeasuredGeometry, {
      passive: true,
    });

    return () => {
      if (pendingRestoreRafRef.current !== null) {
        window.cancelAnimationFrame(pendingRestoreRafRef.current);
        pendingRestoreRafRef.current = null;
      }
      observer?.disconnect();
      window.removeEventListener("resize", handleMeasuredGeometry);
    };
  }, [scheduleRestore]);

  // Deterministic round-trip hook when crossing <1280 <-> >=1280 or day <-> week view.
  useEffect(() => {
    if (!isVisible) {
      if (pendingRestoreRafRef.current !== null) {
        window.cancelAnimationFrame(pendingRestoreRafRef.current);
        pendingRestoreRafRef.current = null;
      }
      const el = gridScrollRef.current;
      if (el && el.clientHeight > 0 && el.clientWidth > 0) {
        const ctx = latestContextRef.current;
        const captured = captureGridReadingAnchor(
          {
            scrollTop: el.scrollTop,
            scrollLeft: el.scrollLeft,
            scrollHeight: el.scrollHeight,
            scrollWidth: el.scrollWidth,
            clientHeight: el.clientHeight,
            clientWidth: el.clientWidth,
          },
          {
            weekMonday: ctx.weekMonday,
            selectedDate: ctx.selectedDate,
            selectedOccurrenceId: ctx.selectedOccurrenceId,
          },
        );
        if (captured) {
          readingAnchorRef.current = captured;
        }
      }
      wasVisibleRef.current = false;
      return;
    }

    if (!wasVisibleRef.current) {
      scheduleRestore(true);
    }
  }, [isVisible, scheduleRestore]);

  // Trigger a short, interruptible directional nudge ONLY when the visible week changes,
  // never unmounting the grid DOM or disturbing day-header focus on same-week day clicks.
  useEffect(() => {
    const prevWeekMonday = prevWeekMondayRef.current;
    prevWeekMondayRef.current = weekMonday;

    if (!prevWeekMonday || prevWeekMonday === weekMonday) {
      return;
    }

    const el = gridBodyRef.current;
    if (!el || typeof el.animate !== "function") {
      return;
    }

    if (
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const direction =
      navDirection === "backward" || weekMonday < prevWeekMonday ? -1 : 1;

    activeAnimRef.current?.cancel();
    activeAnimRef.current = el.animate(
      [
        { opacity: 0.92, transform: `translateX(${direction * 10}px)` },
        { opacity: 1, transform: "translateX(0px)" },
      ],
      {
        duration: 210,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
      },
    );

    return () => {
      activeAnimRef.current?.cancel();
    };
  }, [weekMonday, navDirection]);

  const weekHasFixtureToday =
    fixtureLoaded && days.some((day) => day.date === FIXTURE_TODAY);
  const nowTopPx =
    ((FIXTURE_NOW_MINUTES - GRID_START_MINUTES) / 60) * HOUR_HEIGHT_PX;

  const handleDayHeaderKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % days.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + days.length) % days.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = days.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const targetDay = days[nextIndex];
      if (targetDay) {
        onSelectDate(targetDay.date);
        const button = document.querySelector<HTMLButtonElement>(
          `[data-sc5-week-header="${targetDay.date}"]`,
        );
        button?.focus();
      }
    }
  };

  return (
    <section
      aria-label={copy.grid.title}
      className="sc5-panel flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl"
    >
      {/* Grid top metadata strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sc5-border)] px-4 py-2.5">
        <span className="text-[11px] font-semibold tracking-[0.09em] text-[var(--sc5-text-muted)]">
          {copy.grid.title}
        </span>
        <span className="text-xs font-medium tabular-nums text-[var(--sc5-text-muted)]">
          08:00–18:00 · {copy.grid.timezoneLabel}
        </span>
      </div>

      {/* Stable week body (never unmounted across day or week navigation) */}
      <div ref={gridBodyRef} data-sc5-week-grid-body>
        <div
          ref={gridScrollRef}
          data-sc5-week-grid-scroll
          onScroll={handleGridScroll}
          className="max-h-[min(660px,max(280px,calc(100dvh-250px)))] overflow-auto overscroll-contain"
        >
          <div className="min-w-[600px]">
            {/* Sticky day header + all-day lane share the exact column track with the timed grid */}
            <div
              data-sc5-week-grid-sticky-header
              className="sticky top-0 z-20 bg-[var(--sc5-surface)]"
            >
              {/* Day column header row */}
              <div className="grid grid-cols-[58px_repeat(7,minmax(0,1fr))] border-b border-[var(--sc5-border)]">
                <div
                  className="sticky left-0 z-30 border-r border-[var(--sc5-grid-line)] bg-[var(--sc5-surface)]"
                  aria-hidden="true"
                />
                {days.map((day, idx) => {
                  const isSelected = day.date === selectedDate;
                  const isToday = day.date === FIXTURE_TODAY;
                  const conflictCount = day.conflicts.length;
                  const loadLabel =
                    day.totalMinutes > 0
                      ? formatDurationCompact(day.totalMinutes)
                      : copy.grid.freeDayLabel;

                  return (
                    <div
                      key={day.weekday}
                      className={`border-r border-[var(--sc5-grid-line)] transition-colors duration-150 last:border-r-0 ${
                        isSelected ? "bg-[var(--sc5-day-active-bg)]" : ""
                      }`}
                    >
                      <button
                        type="button"
                        data-sc5-week-header={day.date}
                        aria-pressed={isSelected}
                        onClick={() => onSelectDate(day.date)}
                        onKeyDown={(e) => handleDayHeaderKeyDown(e, idx)}
                        className="sc5-focus-ring sc5-press flex min-h-16 w-full flex-col items-center justify-center gap-0.5 px-1 py-2 text-center hover:bg-[var(--sc5-surface-subtle)]"
                      >
                        <span
                          className={`text-[10px] font-semibold tracking-[0.08em] ${
                            isSelected
                              ? "text-[var(--sc5-accent)]"
                              : "text-[var(--sc5-text-muted)]"
                          }`}
                        >
                          {copy.weekdaysShort[day.weekday]}
                        </span>{" "}
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors duration-150 ${
                            isSelected
                              ? "sc5-raised-pill bg-[var(--sc5-day-pill-bg)] text-[var(--sc5-day-pill-ink)]"
                              : isToday
                                ? "border border-[var(--sc5-accent-soft-border)] text-[var(--sc5-text)]"
                                : "text-[var(--sc5-text)]"
                          }`}
                        >
                          {day.dayNumber}
                        </span>{" "}
                        {conflictCount > 0 ? (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[var(--sc5-conflict-badge-bg)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[var(--sc5-conflict-badge-ink)]">
                            <AlertTriangle
                              className="h-2.5 w-2.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{conflictCount}</span>
                            <span className="sr-only">
                              {conflictCount === 1
                                ? " conflito"
                                : ` ${copy.grid.conflictPlural}`}
                            </span>
                          </span>
                        ) : fixtureLoaded ? (
                          <span className="text-[10px] font-medium tabular-nums text-[var(--sc5-text-muted)]">
                            {loadLabel}
                          </span>
                        ) : null}
                        <span className="sr-only">
                          {" — "}
                          {formatAccessibleDayLabel(day.date, copy)}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* All-day lane */}
              <div className="grid grid-cols-[58px_repeat(7,minmax(0,1fr))] border-b border-[var(--sc5-border)] bg-[var(--sc5-surface-raised)]">
                <div className="sticky left-0 z-30 flex items-center justify-end border-r border-[var(--sc5-grid-line)] bg-[var(--sc5-surface-raised)] px-2 py-2 text-[9px] font-semibold tracking-[0.06em] text-[var(--sc5-text-muted)]">
                  {copy.grid.allDayLabel}
                </div>
                {days.map((day) => {
                  const isSelected = day.date === selectedDate;
                  return (
                    <div
                      key={`allday-${day.weekday}`}
                      className={`min-h-[34px] border-r border-[var(--sc5-grid-line)] px-1.5 py-1.5 transition-colors duration-150 last:border-r-0 ${
                        isSelected ? "bg-[var(--sc5-day-active-bg)]" : ""
                      }`}
                    >
                      {day.allDay.map((chip) => (
                        <div
                          key={chip.occurrenceId}
                          className="sc5-raised-pill truncate rounded-md border border-[var(--sc5-ev-neutral-border)] bg-[var(--sc5-ev-neutral-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--sc5-ev-neutral-ink)]"
                          title={`${chip.title} · ${chip.subjectLabel}`}
                        >
                          {chip.title}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Timed 7-day clock grid */}
            <div className="relative grid grid-cols-[58px_repeat(7,minmax(0,1fr))]">
              {/* Time rail with clear hour labels and 12:00 indicator chip */}
              <div
                data-sc5-week-grid-time-rail
                className="sticky left-0 z-[15] border-r border-[var(--sc5-grid-line)] bg-[var(--sc5-surface)]"
                style={{ height: `${GRID_HEIGHT_PX}px` }}
                aria-hidden="true"
              >
                {HOURS.map((hour, index) => (
                  <div
                    key={hour}
                    style={{
                      top: `${index * HOUR_HEIGHT_PX}px`,
                      height: `${HOUR_HEIGHT_PX}px`,
                    }}
                    className="absolute inset-x-0 flex items-start justify-end pr-2 pt-1 text-[11px] font-medium tabular-nums text-[var(--sc5-text-muted)]"
                  >
                    {formatMinutes24h(hour * 60)}
                  </div>
                ))}
                {weekHasFixtureToday ? (
                  <span
                    style={{ top: `${nowTopPx - 9}px` }}
                    className="sc5-btn-primary absolute right-1 z-10 rounded-full bg-[var(--sc5-now-line)] px-1.5 py-0.5 text-[9px] font-bold leading-none tabular-nums text-[var(--sc5-accent-ink)]"
                  >
                    {formatMinutes24h(FIXTURE_NOW_MINUTES)}
                  </span>
                ) : null}
              </div>

              {/* 7 day columns */}
              {days.map((day) => {
                const isSelected = day.date === selectedDate;
                const showNowLine = fixtureLoaded && day.date === FIXTURE_TODAY;

                return (
                  <div
                    key={`col-${day.weekday}`}
                    data-sc5-day-column={day.date}
                    className={`relative border-r border-[var(--sc5-grid-line)] transition-colors duration-150 last:border-r-0 ${
                      isSelected ? "bg-[var(--sc5-day-active-bg)]" : ""
                    }`}
                    style={{ height: `${GRID_HEIGHT_PX}px` }}
                  >
                    {/* Hour rules + subtle half-hour precision guides */}
                    {HOURS.map((hour, index) => (
                      <div
                        key={hour}
                        aria-hidden="true"
                        style={{
                          top: `${index * HOUR_HEIGHT_PX}px`,
                          height: `${HOUR_HEIGHT_PX}px`,
                        }}
                        className="pointer-events-none absolute inset-x-0 border-b border-[var(--sc5-grid-line)] last:border-b-0"
                      >
                        <div
                          className="sc5-grid-half-line absolute inset-x-0"
                          style={{ top: `${HOUR_HEIGHT_PX / 2}px` }}
                        />
                      </div>
                    ))}

                    {/* Computed overlap intersection band directly on the clock grid */}
                    {day.conflicts.map((conflict) => {
                      const bandTopPx =
                        ((conflict.overlapStartMinutes - GRID_START_MINUTES) /
                          60) *
                        HOUR_HEIGHT_PX;
                      const bandHeightPx = Math.max(
                        12,
                        ((conflict.overlapEndMinutes -
                          conflict.overlapStartMinutes) /
                          60) *
                          HOUR_HEIGHT_PX,
                      );
                      return (
                        <div
                          key={`band-${conflict.id}`}
                          data-sc5-overlap-band={conflict.id}
                          aria-hidden="true"
                          style={{
                            top: `${bandTopPx}px`,
                            height: `${bandHeightPx}px`,
                          }}
                          className="sc5-overlap-band pointer-events-none absolute inset-x-0.5 z-[5] rounded-sm"
                        />
                      );
                    })}

                    {/* Current time indicator line on fixture reference day */}
                    {showNowLine ? (
                      <div
                        aria-hidden="true"
                        style={{ top: `${nowTopPx}px` }}
                        className="pointer-events-none absolute inset-x-0 z-10 flex items-center"
                      >
                        <span className="-ml-1 h-2 w-2 rounded-full bg-[var(--sc5-now-line)]" />
                        <span className="h-[1.5px] flex-1 bg-[var(--sc5-now-line)]" />
                      </div>
                    ) : null}

                    {/* Positioned timed events (side-by-side when overlapping) */}
                    {day.positioned.map((entry) => {
                      const occ = entry.occurrence;
                      const durationMinutes =
                        occ.endMinutes - occ.startMinutes;
                      const durationLabel =
                        formatDurationCompact(durationMinutes);
                      const topPx =
                        ((occ.startMinutes - GRID_START_MINUTES) / 60) *
                        HOUR_HEIGHT_PX;
                      const heightPx = Math.max(
                        36,
                        (durationMinutes / 60) * HOUR_HEIGHT_PX - 2,
                      );
                      const leftCss =
                        entry.columnCount > 1
                          ? `calc(${(entry.columnIndex / entry.columnCount) * 100}% + 3px)`
                          : "4px";
                      const widthCss =
                        entry.columnCount > 1
                          ? `calc(${100 / entry.columnCount}% - 6px)`
                          : "calc(100% - 8px)";

                      const isEventSelected =
                        selectedOccurrenceId === occ.occurrenceId;
                      const isHighlighted =
                        highlightedItemId === occ.itemId &&
                        highlightSequence > 0;
                      const pulseClass = isHighlighted
                        ? highlightKind === "undone"
                          ? "sc5-highlight-pulse-undo"
                          : "sc5-highlight-pulse"
                        : "";
                      const rangeLabel = formatTimeRange24h(
                        occ.startMinutes,
                        occ.endMinutes,
                      );
                      const compact = entry.columnCount > 1;
                      const showThirdLine = heightPx >= 64;

                      const secondLineText = compact
                        ? formatMinutes24h(occ.startMinutes)
                        : `${rangeLabel} · ${durationLabel}`;
                      const thirdLineText = showThirdLine
                        ? entry.hasConflict
                          ? copy.inspector.conflictHeading
                          : occ.location
                            ? `${copy.kinds[occ.kind]} · ${occ.location}`
                            : occ.movable
                              ? `${copy.kinds[occ.kind]} · ${copy.inspector.movableBlockBadge}`
                              : copy.kinds[occ.kind]
                        : null;

                      // Keep all visible text tokens verbatim at the start of aria-label
                      // to satisfy WCAG 2.5.3 (label-content-name-mismatch) while retaining full range & date.
                      const visibleLabelPrefix = [
                        occ.title,
                        secondLineText,
                        thirdLineText,
                      ]
                        .filter((part): part is string => Boolean(part))
                        .join(" ");

                      const extraContext: string[] = [
                        formatAccessibleDayLabel(occ.date, copy),
                      ];
                      if (compact) {
                        extraContext.push(`${rangeLabel} (${durationLabel})`);
                      }
                      if (!showThirdLine || entry.hasConflict) {
                        extraContext.push(copy.kinds[occ.kind]);
                        if (occ.location) {
                          extraContext.push(occ.location);
                        }
                      }
                      if (!showThirdLine && entry.hasConflict) {
                        extraContext.push(copy.inspector.conflictHeading);
                      }
                      const ariaLabel = `${visibleLabelPrefix} — ${extraContext.join(", ")}`;

                      return (
                        <button
                          key={occ.occurrenceId}
                          type="button"
                          data-sc5-event-id={occ.itemId}
                          data-sc5-occurrence-id={occ.occurrenceId}
                          data-kind={occ.kind}
                          data-tone={occ.tone}
                          data-conflict={
                            entry.hasConflict && !occ.movable ? "true" : "false"
                          }
                          data-has-conflict={
                            entry.hasConflict ? "true" : "false"
                          }
                          data-selected={isEventSelected ? "true" : "false"}
                          aria-pressed={isEventSelected}
                          aria-label={ariaLabel}
                          onClick={(event) =>
                            onSelectOccurrence(occ, event.currentTarget)
                          }
                          style={{
                            top: `${topPx}px`,
                            height: `${heightPx}px`,
                            left: leftCss,
                            width: widthCss,
                          }}
                          className={`sc5-event-block sc5-focus-ring z-10 flex ${pulseClass}`}
                        >
                          <span
                            className="sc5-event-stripe w-[4px] shrink-0 self-stretch"
                            aria-hidden="true"
                          />
                          <span className="flex min-w-0 flex-1 flex-col justify-start px-1.5 py-1">
                            <span className="flex items-center gap-1">
                              {entry.hasConflict ? (
                                <AlertTriangle
                                  className="h-3 w-3 shrink-0 text-[var(--sc5-conflict-marker)]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <OccurrenceKindIcon occurrence={occ} />
                              )}
                              <span className="truncate text-[11px] font-semibold leading-tight">
                                {occ.title}
                              </span>
                            </span>{" "}
                            <span className="sc5-event-meta mt-0.5 truncate text-[10px] font-medium tabular-nums leading-tight">
                              {secondLineText}
                            </span>
                            {thirdLineText ? (
                              <>
                                {" "}
                                <span className="sc5-event-meta mt-auto truncate pt-0.5 text-[9.5px] font-medium leading-tight">
                                  {thirdLineText}
                                </span>
                              </>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}

              {/* Honest empty opt-in overlay when fictional fixture is not yet loaded */}
              {!fixtureLoaded ? (
                <div className="pointer-events-none absolute inset-0 z-[25] flex items-center justify-center p-6">
                  <div className="sc5-panel pointer-events-auto max-w-md rounded-2xl p-5 text-center">
                    <p className="text-sm font-semibold text-[var(--sc5-text)]">
                      {copy.inspector.optInHeading}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                      {copy.inspector.optInBody}
                    </p>
                    <button
                      type="button"
                      onClick={onLoadFixture}
                      className="sc5-focus-ring sc5-press sc5-btn-primary mt-4 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[var(--sc5-accent)] px-5 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)]"
                    >
                      <Database
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{copy.controls.loadFixture}</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* Legend footer with icon + text semantics (not color alone) */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--sc5-border)] bg-[var(--sc5-surface-raised)] px-4 py-2.5 text-[11px] text-[var(--sc5-text-muted)]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full bg-[var(--sc5-ev-indigo-stripe)]"
              aria-hidden="true"
            />
            <Repeat className="h-3 w-3 shrink-0" aria-hidden="true" />
            {copy.grid.legendClass}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full bg-[var(--sc5-ev-sage-stripe)]"
              aria-hidden="true"
            />
            <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
            {copy.grid.legendStudy}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full bg-[var(--sc5-ev-violet-stripe)]"
              aria-hidden="true"
            />
            <FileCheck2 className="h-3 w-3 shrink-0" aria-hidden="true" />
            {copy.grid.legendAssessment}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle
              className="h-3 w-3 shrink-0 text-[var(--sc5-conflict-marker)]"
              aria-hidden="true"
            />
            {copy.grid.legendConflict}
          </span>
        </div>
        <span>{copy.storage.fictionalCaption}</span>
      </div>
    </section>
  );
}
