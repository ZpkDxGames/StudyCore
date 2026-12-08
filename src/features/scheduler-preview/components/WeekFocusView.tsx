"use client";

import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Database,
  FileCheck2,
  Repeat,
} from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  findConflictsForOccurrence,
  getDayTotalScheduledMinutes,
  proposeSafeRescheduleSlot,
} from "../engine/conflicts";
import {
  formatAccessibleDayLabel,
  formatDayMonthHeading,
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
  SlotProposal,
  TimedOccurrence,
} from "../types";

export interface WeekFocusViewProps {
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
  readonly onSelectDate: (date: CivilDate) => void;
  readonly onInspectOccurrence: (
    occurrence: TimedOccurrence,
    triggerEl: HTMLButtonElement | null,
  ) => void;
  readonly onQuickMoveProposal: (proposal: SlotProposal) => void;
  readonly onLoadFixture: () => void;
}

function getStripeColorVar(
  tone: TimedOccurrence["tone"],
  hasConflict: boolean,
  movable: boolean,
): string {
  if (hasConflict && !movable) {
    return "var(--sc5-ev-conflict-stripe)";
  }
  switch (tone) {
    case "indigo":
      return "var(--sc5-ev-indigo-stripe)";
    case "sky":
      return "var(--sc5-ev-sky-stripe)";
    case "sage":
      return "var(--sc5-ev-sage-stripe)";
    case "violet":
      return "var(--sc5-ev-violet-stripe)";
    default:
      return "var(--sc5-accent)";
  }
}

export function WeekFocusView({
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
  onSelectDate,
  onInspectOccurrence,
  onQuickMoveProposal,
  onLoadFixture,
}: WeekFocusViewProps) {
  const daySummaries = weekDates.map((date) => {
    const expanded = expandScheduleForDate(items, date);
    const conflicts = detectConflictsForDay(expanded.timed);
    const totalMinutes = getDayTotalScheduledMinutes(expanded.timed);
    return {
      date,
      weekday: getIsoWeekday(date),
      dayNumber: parseCivilDateParts(date).day,
      expanded,
      conflicts,
      totalMinutes,
    };
  });

  const maxMinutesInWeek = Math.max(
    60,
    ...daySummaries.map((d) => d.totalMinutes),
  );

  const activeDay =
    daySummaries.find((d) => d.date === selectedDate) ?? daySummaries[0];

  const activeDate = activeDay?.date ?? "";
  const dayContentRef = useRef<HTMLDivElement | null>(null);
  const prevDateRef = useRef<string>(activeDate);
  const activeAnimRef = useRef<Animation | null>(null);

  // Subtle interruptible transition on inner day content only when active day changes,
  // preserving the outer panel surface without remounting or flashing the card background.
  useEffect(() => {
    const prevDate = prevDateRef.current;
    prevDateRef.current = activeDate;

    if (!prevDate || prevDate === activeDate) {
      return;
    }

    const el = dayContentRef.current;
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
      navDirection === "backward" || activeDate < prevDate ? -1 : 1;

    activeAnimRef.current?.cancel();
    activeAnimRef.current = el.animate(
      [
        { opacity: 0.92, transform: `translateX(${direction * 8}px)` },
        { opacity: 1, transform: "translateX(0px)" },
      ],
      {
        duration: 200,
        easing: "cubic-bezier(0.2, 0.75, 0.25, 1)",
      },
    );

    return () => {
      activeAnimRef.current?.cancel();
    };
  }, [activeDate, navDirection]);

  const activeConflict = activeDay?.conflicts[0] ?? null;
  const activeProposal =
    activeDay && activeConflict
      ? proposeSafeRescheduleSlot(activeConflict, activeDay.expanded.timed)
      : null;

  const activeConflictTarget =
    activeDay && activeConflict
      ? activeDay.expanded.timed.find(
          (occ) =>
            occ.occurrenceId ===
            (activeConflict.fixedOccurrenceId ?? activeConflict.firstOccurrenceId),
        ) ?? null
      : null;

  const handleStripKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") {
      nextIndex = (index + 1) % daySummaries.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (index - 1 + daySummaries.length) % daySummaries.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = daySummaries.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const target = daySummaries[nextIndex];
      if (target) {
        onSelectDate(target.date);
        const tabEl = document.querySelector<HTMLButtonElement>(
          `[data-sc5-strip-day="${target.date}"]`,
        );
        tabEl?.focus();
      }
    }
  };

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-4">
      {/* Study B: Thin week overview strip (7 days, readable at 320px without horizontal scroll) */}
      <section
        aria-label={copy.grid.weekOverviewTitle}
        className="sc5-panel rounded-2xl p-3 sm:p-4"
      >
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-[0.09em] text-[var(--sc5-text-muted)]">
            {copy.grid.weekOverviewTitle}
          </span>
          <span className="text-[11px] font-medium text-[var(--sc5-text-muted)]">
            {copy.grid.timezoneLabel}
          </span>
        </div>

        <div
          role="tablist"
          aria-label={copy.grid.weekOverviewTitle}
          className="grid grid-cols-7 gap-1 sm:gap-2"
        >
          {daySummaries.map((day, idx) => {
            const isSelected = day.date === selectedDate;
            const hasConflict = day.conflicts.length > 0;
            const fillPercent =
              day.totalMinutes === 0
                ? 0
                : Math.max(18, Math.round((day.totalMinutes / maxMinutesInWeek) * 100));
            const loadText =
              day.totalMinutes > 0
                ? formatDurationCompact(day.totalMinutes)
                : copy.grid.freeDayLabel;
            const conflictText =
              day.conflicts.length === 1
                ? copy.grid.conflictSingular
                : `${day.conflicts.length} ${copy.grid.conflictPlural}`;

            return (
              <button
                key={day.weekday}
                type="button"
                role="tab"
                data-sc5-strip-day={day.date}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => onSelectDate(day.date)}
                onKeyDown={(e) => handleStripKeyDown(e, idx)}
                className={`sc5-focus-ring sc5-press flex min-h-[58px] min-w-0 flex-col justify-between rounded-xl border px-1 py-1.5 text-left sm:min-h-[76px] sm:px-2.5 sm:py-2 ${
                  isSelected
                    ? "sc5-raised-pill border-[var(--sc5-accent)] bg-[var(--sc5-day-active-bg)]"
                    : "border-[var(--sc5-border)] bg-[var(--sc5-surface-raised)] hover:bg-[var(--sc5-surface-subtle)]"
                }`}
              >
                <div className="flex flex-col items-center sm:flex-row sm:items-baseline sm:justify-between">
                  <span
                    className={`text-[9px] font-semibold tracking-[0.06em] sm:text-[10px] ${
                      isSelected
                        ? "text-[var(--sc5-accent)]"
                        : "text-[var(--sc5-text-muted)]"
                    }`}
                  >
                    {copy.weekdaysShort[day.weekday]}
                  </span>{" "}
                  <span className="hidden text-[11px] font-medium tabular-nums text-[var(--sc5-text-muted)] md:inline">
                    {loadText}
                  </span>
                </div>{" "}

                <div className="mt-0.5 flex items-center justify-center gap-1 sm:justify-between">
                  <span className="text-sm font-semibold tabular-nums text-[var(--sc5-text)] sm:text-base">
                    {day.dayNumber}
                  </span>
                  {hasConflict ? (
                    <span
                      className="inline-flex h-2 w-2 shrink-0 rounded-full bg-[var(--sc5-conflict-marker)] md:hidden"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>{" "}

                <div className="mt-1 hidden text-[10px] font-semibold leading-tight md:block">
                  {hasConflict ? (
                    <span className="inline-flex items-center gap-1 text-[var(--sc5-conflict-heading)]">
                      <AlertTriangle className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{conflictText}</span>
                    </span>
                  ) : day.expanded.allDay.length > 0 ? (
                    <span className="truncate text-[var(--sc5-text-muted)]">
                      {day.expanded.allDay.length === 1
                        ? copy.grid.deliverySingular
                        : `+ ${day.expanded.allDay.length} ${copy.grid.deliveryPlural}`}
                    </span>
                  ) : (
                    <span className="sr-only">{copy.grid.zeroConflictsLabel}</span>
                  )}
                </div>

                <span className="sr-only">
                  {" — "}
                  {formatAccessibleDayLabel(day.date, copy)}
                </span>
                <span className="sr-only md:hidden">
                  {" · "}
                  {loadText}
                  {hasConflict ? ` · ${conflictText}` : ""}
                </span>

                <div
                  aria-hidden="true"
                  className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[var(--sc5-grid-line)]"
                >
                  {fillPercent > 0 ? (
                    <div
                      className={`h-full rounded-full transition-[width] duration-200 ${
                        hasConflict
                          ? "bg-[var(--sc5-conflict-marker)]"
                          : "bg-[var(--sc5-accent)]"
                      }`}
                      style={{ width: `${fillPercent}%` }}
                    />
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Study B: Chosen-day readable schedule (outer panel stays stable without remount) */}
      {activeDay ? (
        <section
          role="tabpanel"
          aria-label={formatAccessibleDayLabel(activeDay.date, copy)}
          className="sc5-panel rounded-2xl p-4 sm:p-5"
        >
          <div ref={dayContentRef} data-sc5-focus-day-body>
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--sc5-border)] pb-3.5">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
                EM FOCO / {copy.weekdaysFull[activeDay.weekday].toUpperCase()}
              </p>
              <h2 className="mt-0.5 text-xl font-semibold tracking-tight text-[var(--sc5-text)] sm:text-2xl">
                {formatDayMonthHeading(activeDay.date, copy)}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                {activeDay.expanded.timed.length}{" "}
                {activeDay.expanded.timed.length === 1
                  ? "compromisso"
                  : "compromissos"}
                {" · "}
                {activeDay.conflicts.length > 0 ? (
                  <span className="font-semibold text-[var(--sc5-conflict-heading)]">
                    {activeDay.conflicts.length === 1
                      ? copy.grid.conflictSingular
                      : `${activeDay.conflicts.length} ${copy.grid.conflictPlural}`}
                  </span>
                ) : (
                  <span>{copy.grid.zeroConflictsLabel}</span>
                )}
              </p>
            </div>

            {activeConflict && activeConflictTarget ? (
              <button
                type="button"
                data-sc5-conflict-trigger
                onClick={(event) =>
                  onInspectOccurrence(activeConflictTarget, event.currentTarget)
                }
                className="sc5-focus-ring sc5-press sc5-raised-pill inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--sc5-conflict-heading)] hover:brightness-95"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{copy.grid.reviewConflictAction}</span>
              </button>
            ) : null}
          </div>

          {/* All-day items on this day */}
          {activeDay.expanded.allDay.length > 0 ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-semibold tracking-[0.08em] text-[var(--sc5-text-muted)]">
                {copy.grid.allDayLabel}:
              </span>
              {activeDay.expanded.allDay.map((chip) => (
                <span
                  key={chip.occurrenceId}
                  className="sc5-raised-pill inline-flex items-center rounded-md border border-[var(--sc5-ev-neutral-border)] bg-[var(--sc5-ev-neutral-bg)] px-2.5 py-1 text-xs font-medium text-[var(--sc5-ev-neutral-ink)]"
                >
                  {chip.title} · {chip.subjectLabel}
                </span>
              ))}
            </div>
          ) : null}

          {/* Empty states vs populated agenda list */}
          {!fixtureLoaded ? (
            <div className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4">
              <p className="text-sm font-semibold text-[var(--sc5-text)]">
                {copy.inspector.optInHeading}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {copy.inspector.optInBody}
              </p>
              <button
                type="button"
                onClick={onLoadFixture}
                className="sc5-focus-ring sc5-press sc5-btn-primary mt-3.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] transition-colors hover:bg-[var(--sc5-accent-hover)] sm:w-auto"
              >
                <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{copy.controls.loadFixture}</span>
              </button>
            </div>
          ) : activeDay.expanded.timed.length === 0 ? (
            <div className="mt-4 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-text)]">
                <CalendarDays
                  className="h-4 w-4 shrink-0 text-[var(--sc5-accent)]"
                  aria-hidden="true"
                />
                <span>{copy.inspector.emptyDayHeading}</span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
                {copy.inspector.emptyDayBody}
              </p>
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-[var(--sc5-grid-line)]">
              {activeDay.expanded.timed.map((occ) => {
                const occConflicts = findConflictsForOccurrence(
                  occ.occurrenceId,
                  activeDay.conflicts,
                );
                const primaryConflict = occConflicts[0] ?? null;
                const hasConflict = primaryConflict !== null;
                const isSelected = selectedOccurrenceId === occ.occurrenceId;
                const isHighlighted =
                  highlightedItemId === occ.itemId && highlightSequence > 0;
                const pulseClass = isHighlighted
                  ? highlightKind === "undone"
                    ? "sc5-highlight-pulse-undo"
                    : "sc5-highlight-pulse"
                  : "";
                const durationLabel = formatDurationCompact(
                  occ.endMinutes - occ.startMinutes,
                );
                const stripeColor = getStripeColorVar(
                  occ.tone,
                  hasConflict,
                  occ.movable,
                );

                return (
                  <li key={occ.occurrenceId} className="py-1.5 first:pt-0 last:pb-0">
                    <button
                      type="button"
                      data-sc5-agenda-event={occ.itemId}
                      data-sc5-occurrence-id={occ.occurrenceId}
                      aria-pressed={isSelected}
                      onClick={(event) =>
                        onInspectOccurrence(occ, event.currentTarget)
                      }
                      className={`sc5-focus-ring sc5-press flex min-h-14 w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                        isSelected
                          ? "bg-[var(--sc5-day-active-bg)] ring-1 ring-[var(--sc5-accent-soft-border)]"
                          : "hover:bg-[var(--sc5-surface-subtle)]"
                      } ${pulseClass}`}
                    >
                      <div className="w-12 shrink-0 text-right tabular-nums">
                        <p className="text-sm font-semibold leading-tight text-[var(--sc5-text)]">
                          {formatMinutes24h(occ.startMinutes)}
                        </p>
                        <p className="text-[11px] font-medium leading-tight text-[var(--sc5-text-muted)]">
                          {formatMinutes24h(occ.endMinutes)}
                        </p>
                      </div>

                      <span
                        aria-hidden="true"
                        className="h-10 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: stripeColor }}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <p className="truncate text-sm font-semibold text-[var(--sc5-text)]">
                            {occ.title}
                          </p>
                          <span className="inline-flex items-center rounded-md border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--sc5-text-muted)]">
                            {durationLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-[var(--sc5-text-muted)]">
                          <span className="inline-flex items-center gap-1">
                            {occ.kind === "class" ? (
                              <Repeat className="h-3 w-3" aria-hidden="true" />
                            ) : occ.kind === "study" ? (
                              <BookOpen className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <FileCheck2 className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{copy.kinds[occ.kind]}</span>
                          </span>
                          {occ.location ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{occ.location}</span>
                            </>
                          ) : null}
                          {occ.isRecurring ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>semanal</span>
                            </>
                          ) : occ.movable ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>movível</span>
                            </>
                          ) : null}
                        </p>

                        {primaryConflict ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--sc5-conflict-badge-bg)] px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-conflict-badge-ink)]">
                            <AlertTriangle
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              {formatTimeRange24h(
                                primaryConflict.overlapStartMinutes,
                                primaryConflict.overlapEndMinutes,
                              )}{" "}
                              em conflito
                            </span>
                          </span>
                        ) : null}
                      </div>

                      <ChevronRight
                        className="h-4 w-4 shrink-0 text-[var(--sc5-text-muted)]"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Study B inline next-free-window resolution strip */}
          {fixtureLoaded && activeProposal ? (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--sc5-text)]">
                  {copy.grid.nextFreeWindowLabel}
                </p>
                <p className="mt-0.5 text-xs tabular-nums text-[var(--sc5-text-secondary)]">
                  <strong>
                    {formatTimeRange24h(
                      activeProposal.proposedStartMinutes,
                      activeProposal.proposedEndMinutes,
                    )}
                  </strong>
                  {activeProposal.fixedTitle
                    ? ` · após ${activeProposal.fixedTitle}`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onQuickMoveProposal(activeProposal)}
                className="sc5-focus-ring sc5-press sc5-raised-pill inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 py-2 text-xs font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
              >
                {copy.grid.moveBlockShort}
              </button>
            </div>
          ) : fixtureLoaded &&
            activeDay.expanded.timed.length > 0 &&
            activeDay.conflicts.length === 0 ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--sc5-text-secondary)]">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
                aria-hidden="true"
              />
              <span>{copy.inspector.zeroConflictHeading}</span>
            </div>
          ) : null}
          </div>
        </section>
      ) : null}

      <p className="px-1 text-[11px] text-[var(--sc5-text-muted)]">
        {copy.grid.loadFootnote} · {copy.storage.fictionalCaption}
      </p>
    </div>
  );
}
