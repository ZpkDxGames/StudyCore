import type {
  AllDayOccurrence,
  CivilDate,
  PositionedOccurrence,
  ScheduleItem,
  SlotProposal,
  TimeConflict,
  TimedOccurrence,
} from "../types";
import { getIsoWeekday } from "./time";

export const DEFAULT_DAY_START_MINUTES = 7 * 60; // 07:00
export const DEFAULT_DAY_END_MINUTES = 22 * 60; // 22:00

export interface OverlapInterval {
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly durationMinutes: number;
}

/**
 * Half-open interval intersection: [startA, endA) overlaps [startB, endB)
 * strictly when max(start) < min(end). Touching endpoints (endA === startB)
 * are NOT a conflict.
 */
export function intervalsOverlap(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): boolean {
  if (endA <= startA || endB <= startB) {
    return false;
  }
  return Math.max(startA, startB) < Math.min(endA, endB);
}

export function getOverlapInterval(
  startA: number,
  endA: number,
  startB: number,
  endB: number,
): OverlapInterval | null {
  if (!intervalsOverlap(startA, endA, startB, endB)) {
    return null;
  }
  const startMinutes = Math.max(startA, startB);
  const endMinutes = Math.min(endA, endB);
  return {
    startMinutes,
    endMinutes,
    durationMinutes: endMinutes - startMinutes,
  };
}

export function makeOccurrenceId(itemId: string, date: CivilDate): string {
  return `${itemId}@${date}`;
}

export interface DayExpandedSchedule {
  readonly date: CivilDate;
  readonly timed: readonly TimedOccurrence[];
  readonly allDay: readonly AllDayOccurrence[];
}

export function expandScheduleForDate(
  items: readonly ScheduleItem[],
  date: CivilDate,
): DayExpandedSchedule {
  const weekday = getIsoWeekday(date);
  const timed: TimedOccurrence[] = [];
  const allDay: AllDayOccurrence[] = [];

  for (const item of items) {
    if (item.allDay) {
      if (item.date === date) {
        allDay.push({
          occurrenceId: makeOccurrenceId(item.id, date),
          itemId: item.id,
          title: item.title,
          subjectLabel: item.subjectLabel,
          kind: "deadline",
          tone: item.tone,
          allDay: true,
          date,
          movable: false,
          isRecurring: false,
        });
      }
      continue;
    }

    const matchesSingle = item.recurrence === null && item.date === date;
    const matchesWeekly =
      item.recurrence !== null &&
      item.recurrence.frequency === "weekly" &&
      item.recurrence.weekday === weekday &&
      date >= item.recurrence.startDate &&
      date <= item.recurrence.endDate;

    if (matchesSingle || matchesWeekly) {
      timed.push({
        occurrenceId: makeOccurrenceId(item.id, date),
        itemId: item.id,
        title: item.title,
        subjectLabel: item.subjectLabel,
        kind: item.kind,
        tone: item.tone,
        allDay: false,
        date,
        startMinutes: item.startMinutes,
        endMinutes: item.endMinutes,
        location: item.location,
        movable: item.movable,
        isRecurring: item.recurrence !== null,
      });
    }
  }

  timed.sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) {
      return a.startMinutes - b.startMinutes;
    }
    if (a.endMinutes !== b.endMinutes) {
      return a.endMinutes - b.endMinutes;
    }
    return a.itemId.localeCompare(b.itemId);
  });

  allDay.sort((a, b) => a.title.localeCompare(b.title));

  return { date, timed, allDay };
}

export function detectConflictsForDay(
  timedOccurrences: readonly TimedOccurrence[],
): readonly TimeConflict[] {
  const conflicts: TimeConflict[] = [];

  for (let i = 0; i < timedOccurrences.length; i += 1) {
    const first = timedOccurrences[i];
    if (!first) {
      continue;
    }
    for (let j = i + 1; j < timedOccurrences.length; j += 1) {
      const second = timedOccurrences[j];
      if (!second) {
        continue;
      }
      if (first.date !== second.date) {
        continue;
      }
      const overlap = getOverlapInterval(
        first.startMinutes,
        first.endMinutes,
        second.startMinutes,
        second.endMinutes,
      );
      if (!overlap) {
        continue;
      }

      let movableOccurrenceId: string | null = null;
      let fixedOccurrenceId: string | null = null;

      if (first.movable && !second.movable) {
        movableOccurrenceId = first.occurrenceId;
        fixedOccurrenceId = second.occurrenceId;
      } else if (!first.movable && second.movable) {
        movableOccurrenceId = second.occurrenceId;
        fixedOccurrenceId = first.occurrenceId;
      } else if (first.movable && second.movable) {
        movableOccurrenceId = second.occurrenceId;
        fixedOccurrenceId = first.occurrenceId;
      }

      conflicts.push({
        id: `${first.occurrenceId}::${second.occurrenceId}`,
        date: first.date,
        overlapStartMinutes: overlap.startMinutes,
        overlapEndMinutes: overlap.endMinutes,
        overlapDurationMinutes: overlap.durationMinutes,
        firstOccurrenceId: first.occurrenceId,
        secondOccurrenceId: second.occurrenceId,
        firstItemId: first.itemId,
        secondItemId: second.itemId,
        movableOccurrenceId,
        fixedOccurrenceId,
      });
    }
  }

  return conflicts;
}

export function findConflictsForOccurrence(
  occurrenceId: string,
  dayConflicts: readonly TimeConflict[],
): readonly TimeConflict[] {
  return dayConflicts.filter(
    (conflict) =>
      conflict.firstOccurrenceId === occurrenceId ||
      conflict.secondOccurrenceId === occurrenceId,
  );
}

/**
 * Computes a safe same-day reschedule slot for a movable study block involved
 * in a conflict, without moving any fixed recurring class.
 */
export function proposeSafeRescheduleSlot(
  conflict: TimeConflict,
  dayTimedOccurrences: readonly TimedOccurrence[],
  bounds: {
    readonly dayStartMinutes?: number;
    readonly dayEndMinutes?: number;
  } = {},
): SlotProposal | null {
  if (!conflict.movableOccurrenceId) {
    return null;
  }

  const target = dayTimedOccurrences.find(
    (occ) => occ.occurrenceId === conflict.movableOccurrenceId,
  );
  if (!target || !target.movable) {
    return null;
  }

  const fixed = conflict.fixedOccurrenceId
    ? dayTimedOccurrences.find(
        (occ) => occ.occurrenceId === conflict.fixedOccurrenceId,
      ) ?? null
    : null;

  const duration = target.endMinutes - target.startMinutes;
  if (duration <= 0) {
    return null;
  }

  const dayStart = bounds.dayStartMinutes ?? DEFAULT_DAY_START_MINUTES;
  const dayEnd = bounds.dayEndMinutes ?? DEFAULT_DAY_END_MINUTES;

  const blockers = dayTimedOccurrences
    .filter((occ) => occ.occurrenceId !== target.occurrenceId)
    .sort((a, b) => a.startMinutes - b.startMinutes);

  const isSlotFree = (candidateStart: number, candidateEnd: number): boolean => {
    if (candidateStart < dayStart || candidateEnd > dayEnd) {
      return false;
    }
    return blockers.every(
      (blocker) =>
        !intervalsOverlap(
          candidateStart,
          candidateEnd,
          blocker.startMinutes,
          blocker.endMinutes,
        ),
    );
  };

  // Strategy 1: earliest safe slot right after the fixed conflicting occurrence ends.
  let cursor = fixed ? fixed.endMinutes : conflict.overlapEndMinutes;
  cursor = Math.max(cursor, dayStart);

  while (cursor + duration <= dayEnd) {
    const candidateEnd = cursor + duration;
    const blocking = blockers.find((blocker) =>
      intervalsOverlap(cursor, candidateEnd, blocker.startMinutes, blocker.endMinutes),
    );
    if (!blocking) {
      return {
        targetItemId: target.itemId,
        targetOccurrenceId: target.occurrenceId,
        targetTitle: target.title,
        fixedTitle: fixed?.title ?? null,
        date: target.date,
        currentStartMinutes: target.startMinutes,
        currentEndMinutes: target.endMinutes,
        proposedStartMinutes: cursor,
        proposedEndMinutes: candidateEnd,
        reason: "after_conflict",
      };
    }
    cursor = Math.max(cursor + 1, blocking.endMinutes);
  }

  // Strategy 2: latest safe slot ending before the fixed occurrence starts.
  let reverseEnd = fixed ? fixed.startMinutes : conflict.overlapStartMinutes;
  reverseEnd = Math.min(reverseEnd, dayEnd);

  while (reverseEnd - duration >= dayStart) {
    const candidateStart = reverseEnd - duration;
    const blocking = blockers
      .slice()
      .reverse()
      .find((blocker) =>
        intervalsOverlap(
          candidateStart,
          reverseEnd,
          blocker.startMinutes,
          blocker.endMinutes,
        ),
      );
    if (!blocking) {
      if (isSlotFree(candidateStart, reverseEnd)) {
        return {
          targetItemId: target.itemId,
          targetOccurrenceId: target.occurrenceId,
          targetTitle: target.title,
          fixedTitle: fixed?.title ?? null,
          date: target.date,
          currentStartMinutes: target.startMinutes,
          currentEndMinutes: target.endMinutes,
          proposedStartMinutes: candidateStart,
          proposedEndMinutes: reverseEnd,
          reason: "before_conflict",
        };
      }
      break;
    }
    reverseEnd = Math.min(reverseEnd - 1, blocking.startMinutes);
  }

  return null;
}

/**
 * Assigns side-by-side layout columns to overlapping timed occurrences
 * so concurrent events never obscure each other in the seven-day clock grid.
 */
export function layoutDayOccurrences(
  timedOccurrences: readonly TimedOccurrence[],
  dayConflicts: readonly TimeConflict[],
): readonly PositionedOccurrence[] {
  if (timedOccurrences.length === 0) {
    return [];
  }

  const conflictingIds = new Set<string>();
  for (const conflict of dayConflicts) {
    conflictingIds.add(conflict.firstOccurrenceId);
    conflictingIds.add(conflict.secondOccurrenceId);
  }

  const sorted = timedOccurrences.slice().sort((a, b) => {
    if (a.startMinutes !== b.startMinutes) {
      return a.startMinutes - b.startMinutes;
    }
    if (a.endMinutes !== b.endMinutes) {
      return a.endMinutes - b.endMinutes;
    }
    return a.itemId.localeCompare(b.itemId);
  });

  // Partition into connected overlap clusters.
  const clusters: TimedOccurrence[][] = [];
  let currentCluster: TimedOccurrence[] = [];
  let clusterEnd = -1;

  for (const occurrence of sorted) {
    if (currentCluster.length === 0) {
      currentCluster.push(occurrence);
      clusterEnd = occurrence.endMinutes;
    } else if (occurrence.startMinutes < clusterEnd) {
      currentCluster.push(occurrence);
      clusterEnd = Math.max(clusterEnd, occurrence.endMinutes);
    } else {
      clusters.push(currentCluster);
      currentCluster = [occurrence];
      clusterEnd = occurrence.endMinutes;
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(currentCluster);
  }

  const positioned: PositionedOccurrence[] = [];

  for (const cluster of clusters) {
    const columnEndTimes: number[] = [];
    const assigned: Array<{ occurrence: TimedOccurrence; columnIndex: number }> = [];

    for (const occurrence of cluster) {
      let placedColumn = -1;
      for (let col = 0; col < columnEndTimes.length; col += 1) {
        const endTime = columnEndTimes[col];
        if (endTime !== undefined && endTime <= occurrence.startMinutes) {
          placedColumn = col;
          columnEndTimes[col] = occurrence.endMinutes;
          break;
        }
      }
      if (placedColumn === -1) {
        placedColumn = columnEndTimes.length;
        columnEndTimes.push(occurrence.endMinutes);
      }
      assigned.push({ occurrence, columnIndex: placedColumn });
    }

    const columnCount = Math.max(1, columnEndTimes.length);
    for (const entry of assigned) {
      positioned.push({
        occurrence: entry.occurrence,
        columnIndex: entry.columnIndex,
        columnCount,
        hasConflict: conflictingIds.has(entry.occurrence.occurrenceId),
      });
    }
  }

  return positioned;
}

export function getDayTotalScheduledMinutes(
  timedOccurrences: readonly TimedOccurrence[],
): number {
  return timedOccurrences.reduce(
    (sum, occurrence) => sum + Math.max(0, occurrence.endMinutes - occurrence.startMinutes),
    0,
  );
}
