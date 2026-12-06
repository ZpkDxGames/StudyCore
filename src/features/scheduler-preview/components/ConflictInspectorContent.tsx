"use client";

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  Database,
  FileCheck2,
  Lock,
  MapPin,
  Repeat,
  Undo2,
  X,
} from "lucide-react";
import type { RefObject } from "react";
import {
  formatDurationCompact,
  formatInspectorDateChip,
  formatMinutes24h,
  formatTimeRange24h,
} from "../engine/time";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type {
  CivilDate,
  SlotProposal,
  TimeConflict,
  TimedOccurrence,
  UndoRescheduleRecord,
} from "../types";
import { PreviewButton } from "./primitives/PreviewButton";
import { PreviewStatusBanner } from "./primitives/PreviewStatusBanner";

export interface ConflictInspectorContentProps {
  readonly copy: SchedulerCopy;
  readonly fixtureLoaded: boolean;
  readonly selectedDate: CivilDate;
  readonly dayTimedCount: number;
  readonly selectedOccurrence: TimedOccurrence | null;
  readonly occurrenceConflict: TimeConflict | null;
  readonly conflictCounterpart: TimedOccurrence | null;
  readonly proposal: SlotProposal | null;
  readonly lastReschedule: UndoRescheduleRecord | null;
  readonly showCloseButton: boolean;
  readonly stickyActionFooter?: boolean;
  /** When false, Undo lives in the Plan header banner so only one actionable Undo exists per context. */
  readonly showUndoAction?: boolean;
  /** When true, keeps event details primary and renders the last move as a compact secondary note. */
  readonly compactChangeSummary?: boolean;
  readonly confirmButtonRef?: RefObject<HTMLButtonElement | null>;
  readonly undoButtonRef?: RefObject<HTMLButtonElement | null>;
  readonly headingRef?: RefObject<HTMLHeadingElement | null>;
  readonly onLoadFixture: () => void;
  readonly onConfirmReschedule: (proposal: SlotProposal) => void;
  readonly onUndoReschedule: () => void;
  readonly onSelectMovedEvent?: () => void;
  readonly onClose?: () => void;
}

function OccurrenceKindIcon({
  kind,
  className,
}: {
  readonly kind: TimedOccurrence["kind"];
  readonly className?: string;
}) {
  if (kind === "class") {
    return <Repeat className={className} aria-hidden="true" />;
  }
  if (kind === "assessment") {
    return <FileCheck2 className={className} aria-hidden="true" />;
  }
  return <BookOpen className={className} aria-hidden="true" />;
}

function OverlapMiniTimeline({
  first,
  second,
  conflict,
  copy,
}: {
  readonly first: TimedOccurrence;
  readonly second: TimedOccurrence;
  readonly conflict: TimeConflict;
  readonly copy: SchedulerCopy;
}) {
  const windowStart = Math.min(first.startMinutes, second.startMinutes);
  const windowEnd = Math.max(first.endMinutes, second.endMinutes);
  const span = Math.max(30, windowEnd - windowStart);

  const barStyle = (occ: TimedOccurrence) => ({
    left: `${((occ.startMinutes - windowStart) / span) * 100}%`,
    width: `${((occ.endMinutes - occ.startMinutes) / span) * 100}%`,
  });

  const overlapLeft = `${((conflict.overlapStartMinutes - windowStart) / span) * 100}%`;
  const overlapWidth = `${((conflict.overlapEndMinutes - conflict.overlapStartMinutes) / span) * 100}%`;

  const ordered = first.movable ? [first, second] : [second, first];

  return (
    <div
      className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3"
      aria-label={`${copy.inspector.timelineHeading}: ${first.title} e ${second.title} se sobrepõem das ${formatTimeRange24h(conflict.overlapStartMinutes, conflict.overlapEndMinutes)}`}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
          {copy.inspector.timelineHeading}
        </span>
        <span className="rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-2 py-0.5 text-[10px] font-semibold tabular-nums text-[var(--sc5-conflict-heading)]">
          {formatTimeRange24h(
            conflict.overlapStartMinutes,
            conflict.overlapEndMinutes,
          )}{" "}
          · {formatDurationCompact(conflict.overlapDurationMinutes)}
        </span>
      </div>

      <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-[var(--sc5-text-muted)]">
        <span>{formatMinutes24h(windowStart)}</span>
        <span>{formatMinutes24h(windowEnd)}</span>
      </div>

      <div className="relative space-y-2 py-1">
        {/* Computed intersection highlight column */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 border-x border-dashed border-[var(--sc5-conflict-marker)] bg-[var(--sc5-conflict-badge-bg)] opacity-45"
          style={{ left: overlapLeft, width: overlapWidth }}
        />

        {ordered.map((occ) => (
          <div key={occ.occurrenceId} className="relative h-7 w-full">
            <div
              style={barStyle(occ)}
              className={`absolute top-0 bottom-0 flex items-center gap-1 truncate rounded-md border px-2 text-[11px] font-semibold ${
                occ.movable
                  ? "border-[var(--sc5-ev-sage-border)] bg-[var(--sc5-ev-sage-bg)] text-[var(--sc5-ev-sage-title)]"
                  : "border-[var(--sc5-ev-conflict-border)] bg-[var(--sc5-ev-conflict-bg)] text-[var(--sc5-ev-conflict-title)]"
              }`}
            >
              {occ.movable ? (
                <BookOpen className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
              ) : (
                <Lock className="h-3 w-3 shrink-0 opacity-85" aria-hidden="true" />
              )}
              <span className="truncate">{occ.title}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sc5-border)] pt-2 text-[10px] font-medium text-[var(--sc5-text-muted)]">
        {ordered.map((occ) => (
          <span
            key={occ.occurrenceId}
            className="inline-flex items-center gap-1 tabular-nums"
          >
            {occ.movable ? (
              <BookOpen className="h-3 w-3 shrink-0 text-[var(--sc5-ev-sage-title)]" aria-hidden="true" />
            ) : (
              <Lock className="h-3 w-3 shrink-0 text-[var(--sc5-conflict-heading)]" aria-hidden="true" />
            )}
            <span>
              {occ.movable
                ? copy.inspector.movableBlockBadge
                : copy.inspector.fixedAnchorBadge}
            </span>
            <span aria-hidden="true">·</span>
            <span>{formatTimeRange24h(occ.startMinutes, occ.endMinutes)}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function ConflictInspectorContent({
  copy,
  fixtureLoaded,
  selectedDate,
  dayTimedCount,
  selectedOccurrence,
  occurrenceConflict,
  conflictCounterpart,
  proposal,
  lastReschedule,
  showCloseButton,
  stickyActionFooter = false,
  showUndoAction = true,
  compactChangeSummary = false,
  confirmButtonRef,
  undoButtonRef,
  headingRef,
  onLoadFixture,
  onConfirmReschedule,
  onUndoReschedule,
  onSelectMovedEvent,
  onClose,
}: ConflictInspectorContentProps) {
  const dateChip = formatInspectorDateChip(selectedDate, copy);
  const nonStickyBottomPad = stickyActionFooter ? "pb-6" : "";

  // 1. Opt-in fictional preview prompt when unloaded
  if (!fixtureLoaded) {
    return (
      <div className={`space-y-4 ${nonStickyBottomPad}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
              {copy.brand.previewBadge}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              {copy.inspector.optInHeading}
            </h2>
          </div>
          {showCloseButton && onClose ? (
            <PreviewButton
              variant="icon"
              onClick={onClose}
              aria-label={copy.controls.closeInspector}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </PreviewButton>
          ) : null}
        </div>

        <p className="text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
          {copy.inspector.optInBody}
        </p>

        <ul className="space-y-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
          {copy.inspector.optInChecklist.map((line) => (
            <li key={line} className="flex items-start gap-2">
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--sc5-accent)]"
                aria-hidden="true"
              />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        <PreviewButton variant="primary" fullWidth onClick={onLoadFixture}>
          <Database className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.controls.loadFixture}</span>
        </PreviewButton>
      </div>
    );
  }

  // 2. Empty day state
  if (dayTimedCount === 0 && !selectedOccurrence) {
    return (
      <div className={`space-y-4 ${nonStickyBottomPad}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--sc5-text-muted)]">
              {copy.inspector.detailsPrefix} / {dateChip}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              {copy.inspector.emptyDayHeading}
            </h2>
          </div>
          {showCloseButton && onClose ? (
            <PreviewButton
              variant="icon"
              onClick={onClose}
              aria-label={copy.controls.closeInspector}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </PreviewButton>
          ) : null}
        </div>

        <div className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-text)]">
            <CalendarDays
              className="h-4 w-4 shrink-0 text-[var(--sc5-accent)]"
              aria-hidden="true"
            />
            <span>{copy.grid.freeDayLabel}</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
            {copy.inspector.emptyDayBody}
          </p>
        </div>
      </div>
    );
  }

  // 3. No event selected on a populated day
  if (!selectedOccurrence) {
    return (
      <div className={`space-y-4 ${nonStickyBottomPad}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--sc5-text-muted)]">
              {copy.inspector.detailsPrefix} / {dateChip}
            </p>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-[var(--sc5-text)]">
              {copy.inspector.noSelectionHeading}
            </h2>
          </div>
          {showCloseButton && onClose ? (
            <PreviewButton
              variant="icon"
              onClick={onClose}
              aria-label={copy.controls.closeInspector}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </PreviewButton>
          ) : null}
        </div>
        <p className="text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
          {copy.inspector.noSelectionBody}
        </p>
      </div>
    );
  }

  const timeRange = formatTimeRange24h(
    selectedOccurrence.startMinutes,
    selectedOccurrence.endMinutes,
  );
  const durationLabel = formatDurationCompact(
    selectedOccurrence.endMinutes - selectedOccurrence.startMinutes,
  );
  const kindMeta = selectedOccurrence.isRecurring
    ? copy.inspector.recurringWeeklyLabel
    : selectedOccurrence.kind === "assessment"
      ? copy.inspector.fixedAssessmentLabel
      : copy.inspector.singleBlockLabel;

  const isRecentRescheduleDay =
    lastReschedule !== null && lastReschedule.date === selectedOccurrence.date;
  const isSelectedEventMoved =
    lastReschedule !== null &&
    (selectedOccurrence.occurrenceId === lastReschedule.occurrenceId ||
      (selectedOccurrence.itemId === lastReschedule.itemId &&
        selectedOccurrence.date === lastReschedule.date));
  const overlapsPreviousRescheduleSlot =
    isRecentRescheduleDay &&
    lastReschedule !== null &&
    selectedOccurrence.startMinutes < lastReschedule.previousEndMinutes &&
    lastReschedule.previousStartMinutes < selectedOccurrence.endMinutes;
  const isOtherEventOnRescheduleDay =
    overlapsPreviousRescheduleSlot && !isSelectedEventMoved;
  const isResolvedContextForStickyFooter = compactChangeSummary
    ? isSelectedEventMoved || isOtherEventOnRescheduleDay
    : isRecentRescheduleDay;

  const fixedOccurrence: TimedOccurrence | null =
    occurrenceConflict && conflictCounterpart
      ? occurrenceConflict.fixedOccurrenceId === selectedOccurrence.occurrenceId
        ? selectedOccurrence
        : occurrenceConflict.fixedOccurrenceId === conflictCounterpart.occurrenceId
          ? conflictCounterpart
          : null
      : null;

  const hasConflictProposal = Boolean(
    occurrenceConflict && conflictCounterpart && proposal,
  );
  const hasStickyConflictFooter = stickyActionFooter && hasConflictProposal;
  const hasStickyResolvedFooter =
    stickyActionFooter &&
    showUndoAction &&
    !(occurrenceConflict && conflictCounterpart) &&
    isResolvedContextForStickyFooter &&
    lastReschedule !== null;
  const needsBottomPad =
    stickyActionFooter && !hasStickyConflictFooter && !hasStickyResolvedFooter;

  return (
    <div
      data-sc5-inspector-body
      className={`space-y-4 ${needsBottomPad ? "pb-6" : ""}`}
    >
      {/* Event header: selected event title, subject, and own times stay primary */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--sc5-text-muted)]">
            {copy.inspector.detailsPrefix} / {dateChip}
          </p>
          <h2
            ref={headingRef}
            tabIndex={-1}
            className="sc5-focus-ring mt-1 rounded-md text-xl font-semibold tracking-tight text-[var(--sc5-text)]"
          >
            {selectedOccurrence.title}
          </h2>
          {selectedOccurrence.subjectLabel.trim().length > 0 ? (
            <p
              data-sc5-inspector-subject
              className="mt-0.5 text-xs font-semibold text-[var(--sc5-text-secondary)]"
            >
              {selectedOccurrence.subjectLabel}
            </p>
          ) : null}

          {/* Semantic kind + duration badges */}
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--sc5-text-secondary)]">
              <OccurrenceKindIcon
                kind={selectedOccurrence.kind}
                className="h-3 w-3 shrink-0"
              />
              <span>{kindMeta}</span>
            </span>
            <span className="inline-flex items-center rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--sc5-text-muted)]">
              {durationLabel}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[var(--sc5-text-muted)]">
            <span
              data-sc5-inspector-time
              className="inline-flex items-center gap-1 tabular-nums text-[var(--sc5-text-secondary)]"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {timeRange}
            </span>
            {selectedOccurrence.location ? (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{selectedOccurrence.location}</span>
              </span>
            ) : null}
          </div>
        </div>

        {showCloseButton && onClose ? (
          <PreviewButton
            variant="icon"
            onClick={onClose}
            aria-label={copy.controls.closeInspector}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </PreviewButton>
        ) : null}
      </div>

      {/* Conflict state (computed from intersecting intervals) */}
      {occurrenceConflict && conflictCounterpart ? (
        <div className="space-y-4">
          <PreviewStatusBanner
            compact
            tone="conflict"
            ariaLabel={copy.inspector.conflictHeading}
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-conflict-heading)]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.inspector.conflictHeading}</span>
            </div>

            <p className="mt-2 text-sm font-semibold text-[var(--sc5-conflict-ink)]">
              {conflictCounterpart.title}
            </p>
            <p className="mt-0.5 text-xs font-medium tabular-nums text-[var(--sc5-conflict-ink)]">
              {copy.inspector.overlapPrefix}:{" "}
              <strong>
                {formatTimeRange24h(
                  occurrenceConflict.overlapStartMinutes,
                  occurrenceConflict.overlapEndMinutes,
                )}
              </strong>{" "}
              ({formatDurationCompact(occurrenceConflict.overlapDurationMinutes)})
            </p>

            {proposal ? (
              <div className="mt-3 border-t border-[var(--sc5-conflict-border)] pt-3">
                <p className="text-xs font-semibold text-[var(--sc5-conflict-ink)]">
                  {copy.inspector.moveStudyTitle}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--sc5-conflict-ink)]">
                  {copy.inspector.moveStudyBody(
                    proposal.fixedTitle ?? selectedOccurrence.title,
                  )}
                </p>
              </div>
            ) : null}
          </PreviewStatusBanner>

          <OverlapMiniTimeline
            first={selectedOccurrence}
            second={conflictCounterpart}
            conflict={occurrenceConflict}
            copy={copy}
          />

          {proposal ? (
            <div className="space-y-3">
              {/* Structured Before -> After change summary */}
              <div
                data-sc5-before-after
                className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3.5"
              >
                <p className="text-[10px] font-semibold tracking-[0.09em] uppercase text-[var(--sc5-text-muted)]">
                  {copy.inspector.beforeAfterHeading}
                </p>

                <div className="mt-2.5 space-y-2.5">
                  <div className="sc5-raised-pill rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[var(--sc5-text)]">
                        {proposal.targetTitle}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--sc5-ev-sage-border)] bg-[var(--sc5-ev-sage-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-ev-sage-title)]">
                        <BookOpen className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span>{copy.inspector.movableBlockBadge}</span>
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs tabular-nums">
                      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[var(--sc5-text-muted)]">
                        <span className="text-[10px] font-semibold uppercase">
                          {copy.inspector.beforeLabel}
                        </span>
                        <span className="line-through">
                          {formatTimeRange24h(
                            proposal.currentStartMinutes,
                            proposal.currentEndMinutes,
                          )}
                        </span>
                      </span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-[var(--sc5-accent)]"
                        aria-hidden="true"
                      />
                      <span className="inline-flex items-center gap-1 rounded-md border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2 py-0.5 font-semibold text-[var(--sc5-accent-soft-ink)]">
                        <span className="text-[10px] font-semibold uppercase">
                          {copy.inspector.afterLabel}
                        </span>
                        <span>
                          {formatTimeRange24h(
                            proposal.proposedStartMinutes,
                            proposal.proposedEndMinutes,
                          )}
                        </span>
                      </span>
                    </div>
                  </div>

                  {fixedOccurrence ? (
                    <div className="sc5-raised-pill flex items-center justify-between gap-2 rounded-lg border border-[var(--sc5-border)] bg-[var(--sc5-surface)] px-2.5 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[var(--sc5-text)]">
                          {fixedOccurrence.title}
                        </p>
                        <p className="mt-0.5 text-[11px] tabular-nums text-[var(--sc5-text-muted)]">
                          {formatTimeRange24h(
                            fixedOccurrence.startMinutes,
                            fixedOccurrence.endMinutes,
                          )}
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                        <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                        <span>{copy.inspector.fixedAnchorBadge}</span>
                      </span>
                    </div>
                  ) : null}
                </div>

                <p className="mt-2.5 text-[11px] font-medium text-[var(--sc5-text-muted)]">
                  {copy.inspector.proposalHeading}:{" "}
                  <span className="text-[var(--sc5-text-secondary)]">
                    {proposal.reason === "after_conflict" && proposal.fixedTitle
                      ? copy.inspector.proposalAfterLabel(proposal.fixedTitle)
                      : copy.inspector.proposalBeforeLabel}
                  </span>
                </p>
              </div>

              {!hasStickyConflictFooter ? (
                <>
                  <PreviewButton
                    ref={confirmButtonRef}
                    variant="primary"
                    fullWidth
                    onClick={() => onConfirmReschedule(proposal)}
                  >
                    {copy.inspector.confirmMoveAction}
                  </PreviewButton>

                  <p className="text-xs leading-relaxed text-[var(--sc5-text-muted)]">
                    {copy.inspector.classStaysNotice}
                  </p>
                </>
              ) : (
                <p className="pb-1 text-xs leading-relaxed text-[var(--sc5-text-muted)]">
                  {copy.inspector.classStaysNotice}
                </p>
              )}
            </div>
          ) : (
            <p className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-3 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
              {copy.inspector.noSlotAvailable}
            </p>
          )}
        </div>
      ) : !compactChangeSummary && isRecentRescheduleDay && lastReschedule ? (
        /* Preserved full resolved card for off-pilot consumers (e.g. disabled IDB preview) */
        <PreviewStatusBanner
          compact
          tone="resolved"
          animated
          ariaLabel={copy.inspector.conflictResolvedHeading}
          className="space-y-3"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-resolved-heading)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.inspector.conflictResolvedHeading}</span>
          </div>
          <p className="text-xs leading-relaxed text-[var(--sc5-resolved-ink)]">
            {copy.inspector.conflictResolvedBody(
              lastReschedule.title,
              formatTimeRange24h(
                lastReschedule.newStartMinutes,
                lastReschedule.newEndMinutes,
              ),
            )}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-[var(--sc5-resolved-border)] bg-[var(--sc5-surface)] px-2.5 py-2 text-xs tabular-nums">
            <span className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
              {copy.inspector.beforeLabel}
            </span>
            <span className="text-[var(--sc5-text-muted)] line-through">
              {formatTimeRange24h(
                lastReschedule.previousStartMinutes,
                lastReschedule.previousEndMinutes,
              )}
            </span>
            <ArrowRight
              className="h-3 w-3 shrink-0 text-[var(--sc5-resolved-heading)]"
              aria-hidden="true"
            />
            <span className="text-[10px] font-semibold uppercase text-[var(--sc5-resolved-heading)]">
              {copy.inspector.afterLabel}
            </span>
            <span className="font-semibold text-[var(--sc5-text)]">
              {formatTimeRange24h(
                lastReschedule.newStartMinutes,
                lastReschedule.newEndMinutes,
              )}
            </span>
          </div>
          {showUndoAction && !hasStickyResolvedFooter ? (
            <PreviewButton
              ref={undoButtonRef}
              variant="resolved"
              fullWidth
              data-sc5-undo-action="inspector"
              onClick={onUndoReschedule}
            >
              <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{copy.inspector.undoMoveAction}</span>
            </PreviewButton>
          ) : null}
        </PreviewStatusBanner>
      ) : (
        /* Primary selected-event zero-conflict state + optional compact secondary last-move note */
        <div className="space-y-3">
          <section
            aria-label={copy.inspector.zeroConflictHeading}
            className="rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] p-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sc5-text)]">
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[var(--sc5-resolved-heading)]"
                aria-hidden="true"
              />
              <span>{copy.inspector.zeroConflictHeading}</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--sc5-text-secondary)]">
              {copy.inspector.zeroConflictBody}
            </p>
          </section>

          {compactChangeSummary && isSelectedEventMoved && lastReschedule ? (
            <div
              data-sc5-last-move-note="self"
              className="space-y-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-3 text-xs"
            >
              <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                {copy.inspector.lastAdjustmentSelfHeading}
              </p>
              <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                <span className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                  {copy.inspector.beforeLabel}
                </span>
                <span className="text-[var(--sc5-text-muted)] line-through">
                  {formatTimeRange24h(
                    lastReschedule.previousStartMinutes,
                    lastReschedule.previousEndMinutes,
                  )}
                </span>
                <ArrowRight
                  className="h-3 w-3 shrink-0 text-[var(--sc5-resolved-heading)]"
                  aria-hidden="true"
                />
                <span className="text-[10px] font-semibold uppercase text-[var(--sc5-resolved-heading)]">
                  {copy.inspector.afterLabel}
                </span>
                <span className="font-semibold text-[var(--sc5-text)]">
                  {formatTimeRange24h(
                    lastReschedule.newStartMinutes,
                    lastReschedule.newEndMinutes,
                  )}
                </span>
              </div>
            </div>
          ) : compactChangeSummary &&
            isOtherEventOnRescheduleDay &&
            lastReschedule ? (
            <div
              data-sc5-last-move-note="other"
              className="space-y-2 rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface)] p-3 text-xs"
            >
              <p className="text-[10px] font-semibold tracking-[0.08em] uppercase text-[var(--sc5-text-muted)]">
                {copy.inspector.lastAdjustmentOtherHeading}
              </p>
              <p className="leading-relaxed text-[var(--sc5-text-secondary)]">
                {copy.inspector.newTimePrefix}{" "}
                <strong className="text-[var(--sc5-text)]">
                  {lastReschedule.title}
                </strong>
                :{" "}
                <span className="font-semibold tabular-nums text-[var(--sc5-text)]">
                  {formatTimeRange24h(
                    lastReschedule.newStartMinutes,
                    lastReschedule.newEndMinutes,
                  )}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5 tabular-nums">
                <span className="text-[10px] font-semibold uppercase text-[var(--sc5-text-muted)]">
                  {copy.inspector.beforeLabel}
                </span>
                <span className="text-[var(--sc5-text-muted)] line-through">
                  {formatTimeRange24h(
                    lastReschedule.previousStartMinutes,
                    lastReschedule.previousEndMinutes,
                  )}
                </span>
                <ArrowRight
                  className="h-3 w-3 shrink-0 text-[var(--sc5-resolved-heading)]"
                  aria-hidden="true"
                />
                <span className="text-[10px] font-semibold uppercase text-[var(--sc5-resolved-heading)]">
                  {copy.inspector.afterLabel}
                </span>
                <span className="font-semibold text-[var(--sc5-text)]">
                  {formatTimeRange24h(
                    lastReschedule.newStartMinutes,
                    lastReschedule.newEndMinutes,
                  )}
                </span>
              </div>
              {onSelectMovedEvent ? (
                <PreviewButton
                  variant="secondary"
                  size="sm"
                  data-sc5-inspect-moved-event=""
                  onClick={onSelectMovedEvent}
                >
                  <span>
                    {copy.inspector.inspectMovedEventAction(lastReschedule.title)}
                  </span>
                </PreviewButton>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {/* Solid sticky action footer inside compact sheet so Move/Undo + Before/After times stay visible without scrolling */}
      {hasStickyConflictFooter && proposal ? (
        <div
          data-sc5-sheet-action-footer="move"
          className="sc5-sheet-sticky-footer -mx-4 space-y-2 px-4 pt-3 sm:-mx-6 sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] tabular-nums">
            <span className="truncate font-semibold text-[var(--sc5-text)]">
              {proposal.targetTitle}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--sc5-text-muted)] line-through">
                {formatTimeRange24h(
                  proposal.currentStartMinutes,
                  proposal.currentEndMinutes,
                )}
              </span>
              <ArrowRight
                className="h-3 w-3 shrink-0 text-[var(--sc5-accent)]"
                aria-hidden="true"
              />
              <span className="rounded-md bg-[var(--sc5-accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--sc5-accent-soft-ink)]">
                {formatTimeRange24h(
                  proposal.proposedStartMinutes,
                  proposal.proposedEndMinutes,
                )}
              </span>
            </span>
          </div>
          <PreviewButton
            ref={confirmButtonRef}
            variant="primary"
            fullWidth
            onClick={() => onConfirmReschedule(proposal)}
          >
            {copy.inspector.confirmMoveAction}
          </PreviewButton>
        </div>
      ) : hasStickyResolvedFooter && lastReschedule ? (
        <div
          data-sc5-sheet-action-footer="undo"
          className="sc5-sheet-sticky-footer -mx-4 space-y-2 px-4 pt-3 sm:-mx-6 sm:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[11px] tabular-nums">
            <span className="inline-flex min-w-0 items-center gap-1 font-semibold text-[var(--sc5-resolved-heading)]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {copy.inspector.conflictResolvedHeading} · {lastReschedule.title}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="text-[var(--sc5-text-muted)] line-through">
                {formatTimeRange24h(
                  lastReschedule.previousStartMinutes,
                  lastReschedule.previousEndMinutes,
                )}
              </span>
              <ArrowRight
                className="h-3 w-3 shrink-0 text-[var(--sc5-resolved-heading)]"
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--sc5-text)]">
                {formatTimeRange24h(
                  lastReschedule.newStartMinutes,
                  lastReschedule.newEndMinutes,
                )}
              </span>
            </span>
          </div>
          <PreviewButton
            ref={undoButtonRef}
            variant="resolved"
            fullWidth
            data-sc5-undo-action="sheet"
            onClick={onUndoReschedule}
          >
            <Undo2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{copy.inspector.undoMoveAction}</span>
          </PreviewButton>
        </div>
      ) : null}
    </div>
  );
}
