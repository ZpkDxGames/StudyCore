import { describe, expect, it } from "vitest";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  getOverlapInterval,
  intervalsOverlap,
  layoutDayOccurrences,
  makeOccurrenceId,
  proposeSafeRescheduleSlot,
} from "@/features/scheduler-preview/engine/conflicts";
import {
  createFictionalWeekFixture,
  FIXTURE_TODAY,
  WEDNESDAY_LAB_ITEM_ID,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "@/features/scheduler-preview/engine/fixture";
import {
  createInitialSchedulerState,
  schedulerPreviewReducer,
} from "@/features/scheduler-preview/engine/reducer";
import { formatTimeRange24h } from "@/features/scheduler-preview/engine/time";
import type { ScheduleItem } from "@/features/scheduler-preview/types";

describe("scheduler-preview interval overlap edges", () => {
  it("treats touching end/start intervals as non-conflicting", () => {
    // 14:00–16:00 touching 16:00–17:30
    expect(intervalsOverlap(14 * 60, 16 * 60, 16 * 60, 17 * 60 + 30)).toBe(false);
    expect(getOverlapInterval(14 * 60, 16 * 60, 16 * 60, 17 * 60 + 30)).toBeNull();

    // 12:00–13:30 touching 13:30–15:00
    expect(intervalsOverlap(12 * 60, 13 * 60 + 30, 13 * 60 + 30, 15 * 60)).toBe(
      false,
    );
  });

  it("detects exact intersection for partial, single-minute, contained, and identical overlaps", () => {
    // 13:30–15:00 vs 14:00–16:00 -> 14:00–15:00 (60 min)
    expect(getOverlapInterval(13 * 60 + 30, 15 * 60, 14 * 60, 16 * 60)).toEqual({
      startMinutes: 14 * 60,
      endMinutes: 15 * 60,
      durationMinutes: 60,
    });

    // 1-minute overlap
    expect(getOverlapInterval(13 * 60, 14 * 60 + 1, 14 * 60, 15 * 60)).toEqual({
      startMinutes: 14 * 60,
      endMinutes: 14 * 60 + 1,
      durationMinutes: 1,
    });

    // Contained interval
    expect(getOverlapInterval(10 * 60, 13 * 60, 11 * 60, 12 * 60)).toEqual({
      startMinutes: 11 * 60,
      endMinutes: 12 * 60,
      durationMinutes: 60,
    });

    // Invalid / zero-length intervals never conflict
    expect(intervalsOverlap(14 * 60, 14 * 60, 13 * 60, 15 * 60)).toBe(false);
  });
});

describe("scheduler-preview recurrence fixture and conflict resolution", () => {
  it("expands the weekly recurring Wednesday Lab across term weeks while keeping the study block single-date", () => {
    const items = createFictionalWeekFixture();

    const prevWed = expandScheduleForDate(items, "2026-12-02");
    expect(prevWed.timed.some((o) => o.itemId === WEDNESDAY_LAB_ITEM_ID)).toBe(true);
    expect(
      prevWed.timed.some((o) => o.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID),
    ).toBe(false);
    expect(detectConflictsForDay(prevWed.timed)).toHaveLength(0);

    const targetWed = expandScheduleForDate(items, FIXTURE_TODAY);
    expect(targetWed.timed.some((o) => o.itemId === WEDNESDAY_LAB_ITEM_ID)).toBe(
      true,
    );
    expect(
      targetWed.timed.some((o) => o.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID),
    ).toBe(true);

    const nextWed = expandScheduleForDate(items, "2026-12-16");
    expect(nextWed.timed.some((o) => o.itemId === WEDNESDAY_LAB_ITEM_ID)).toBe(true);
    expect(
      nextWed.timed.some((o) => o.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID),
    ).toBe(false);
    expect(detectConflictsForDay(nextWed.timed)).toHaveLength(0);

    // After semester end (2026-12-18), recurring class stops
    const afterTermWed = expandScheduleForDate(items, "2026-12-23");
    expect(afterTermWed.timed).toHaveLength(0);

    // Sunday Dec 13 is completely empty
    const sunday = expandScheduleForDate(items, "2026-12-13");
    expect(sunday.timed).toHaveLength(0);
    expect(sunday.allDay).toHaveLength(0);

    // Friday Dec 11 all-day item does not trigger timed conflict
    const friday = expandScheduleForDate(items, "2026-12-11");
    expect(friday.allDay).toHaveLength(1);
    expect(detectConflictsForDay(friday.timed)).toHaveLength(0);
  });

  it("computes the 14:00–15:00 conflict, lays overlapping blocks side-by-side, and proposes 16:00–17:30 without moving the class", () => {
    const items = createFictionalWeekFixture();
    const wed = expandScheduleForDate(items, FIXTURE_TODAY);
    const conflicts = detectConflictsForDay(wed.timed);

    expect(conflicts).toHaveLength(1);
    const conflict = conflicts[0]!;
    expect(
      formatTimeRange24h(conflict.overlapStartMinutes, conflict.overlapEndMinutes),
    ).toBe("14:00–15:00");
    expect(conflict.overlapDurationMinutes).toBe(60);
    expect(conflict.movableOccurrenceId).toBe(
      makeOccurrenceId(WEDNESDAY_STUDY_BLOCK_ITEM_ID, FIXTURE_TODAY),
    );
    expect(conflict.fixedOccurrenceId).toBe(
      makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
    );

    const proposal = proposeSafeRescheduleSlot(conflict, wed.timed);
    expect(proposal).not.toBeNull();
    expect(proposal?.targetItemId).toBe(WEDNESDAY_STUDY_BLOCK_ITEM_ID);
    expect(
      formatTimeRange24h(
        proposal!.proposedStartMinutes,
        proposal!.proposedEndMinutes,
      ),
    ).toBe("16:00–17:30");

    const positioned = layoutDayOccurrences(wed.timed, conflicts);
    const calc = positioned.find((p) => p.occurrence.itemId === "class-calculo-wed");
    const study = positioned.find(
      (p) => p.occurrence.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    const lab = positioned.find(
      (p) => p.occurrence.itemId === WEDNESDAY_LAB_ITEM_ID,
    );

    expect(calc?.columnCount).toBe(1);
    expect(calc?.hasConflict).toBe(false);
    expect(study?.columnCount).toBe(2);
    expect(lab?.columnCount).toBe(2);
    expect(study?.columnIndex).not.toBe(lab?.columnIndex);
    expect(study?.hasConflict).toBe(true);
    expect(lab?.hasConflict).toBe(true);
  });

  it("skips later occupied slots when proposing a safe reschedule window", () => {
    const base = createFictionalWeekFixture();
    const eveningBlocker: ScheduleItem = {
      id: "class-extra-wed",
      title: "Seminário",
      subjectLabel: "Seminário",
      kind: "class",
      tone: "sky",
      allDay: false,
      date: FIXTURE_TODAY,
      recurrence: null,
      startMinutes: 16 * 60, // 16:00
      endMinutes: 17 * 60, // 17:00
      movable: false,
    };

    const wed = expandScheduleForDate([...base, eveningBlocker], FIXTURE_TODAY);
    const conflicts = detectConflictsForDay(wed.timed);
    expect(conflicts).toHaveLength(1);

    const proposal = proposeSafeRescheduleSlot(conflicts[0]!, wed.timed);
    expect(proposal).not.toBeNull();
    expect(
      formatTimeRange24h(
        proposal!.proposedStartMinutes,
        proposal!.proposedEndMinutes,
      ),
    ).toBe("17:00–18:30");
  });

  it("executes opt-in load -> confirm reschedule -> undo while preserving date/selection context and restoring exact overlap", () => {
    // Starts empty (strictly opt-in)
    const initial = createInitialSchedulerState();
    expect(initial.fixtureLoaded).toBe(false);
    expect(initial.items).toHaveLength(0);

    // Load opt-in fictional week
    const loaded = schedulerPreviewReducer(initial, {
      type: "LOAD_FICTIONAL_FIXTURE",
    });
    expect(loaded.fixtureLoaded).toBe(true);
    expect(loaded.selectedDate).toBe(FIXTURE_TODAY);
    expect(loaded.selectedOccurrenceId).toBe(
      makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
    );

    const wedBefore = expandScheduleForDate(loaded.items, FIXTURE_TODAY);
    const conflictsBefore = detectConflictsForDay(wedBefore.timed);
    expect(conflictsBefore).toHaveLength(1);
    const proposal = proposeSafeRescheduleSlot(conflictsBefore[0]!, wedBefore.timed)!;

    // Confirm reschedule
    const moved = schedulerPreviewReducer(loaded, {
      type: "CONFIRM_RESCHEDULE",
      itemId: proposal.targetItemId,
      proposedStartMinutes: proposal.proposedStartMinutes,
      proposedEndMinutes: proposal.proposedEndMinutes,
    });
    expect(moved.selectedDate).toBe(FIXTURE_TODAY);
    expect(moved.selectedOccurrenceId).toBe(loaded.selectedOccurrenceId);
    expect(moved.lastReschedule).not.toBeNull();
    expect(moved.liveAnnouncement).toContain("16:00–17:30");
    expect(moved.liveAnnouncement).toContain("Laboratório de dados");

    const wedAfterMove = expandScheduleForDate(moved.items, FIXTURE_TODAY);
    expect(detectConflictsForDay(wedAfterMove.timed)).toHaveLength(0);

    const labAfterMove = wedAfterMove.timed.find(
      (o) => o.itemId === WEDNESDAY_LAB_ITEM_ID,
    );
    const studyAfterMove = wedAfterMove.timed.find(
      (o) => o.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(
      formatTimeRange24h(labAfterMove!.startMinutes, labAfterMove!.endMinutes),
    ).toBe("14:00–16:00");
    expect(
      formatTimeRange24h(studyAfterMove!.startMinutes, studyAfterMove!.endMinutes),
    ).toBe("16:00–17:30");

    const layoutAfterMove = layoutDayOccurrences(wedAfterMove.timed, []);
    expect(layoutAfterMove.every((p) => p.columnCount === 1)).toBe(true);

    // Undo reschedule -> visibly restores 14:00–15:00 overlap and side-by-side layout
    const undone = schedulerPreviewReducer(moved, { type: "UNDO_RESCHEDULE" });
    expect(undone.selectedDate).toBe(FIXTURE_TODAY);
    expect(undone.selectedOccurrenceId).toBe(loaded.selectedOccurrenceId);
    expect(undone.lastReschedule).toBeNull();
    expect(undone.liveAnnouncement).toContain("13:30–15:00");

    const wedAfterUndo = expandScheduleForDate(undone.items, FIXTURE_TODAY);
    const conflictsAfterUndo = detectConflictsForDay(wedAfterUndo.timed);
    expect(conflictsAfterUndo).toHaveLength(1);
    expect(
      formatTimeRange24h(
        conflictsAfterUndo[0]!.overlapStartMinutes,
        conflictsAfterUndo[0]!.overlapEndMinutes,
      ),
    ).toBe("14:00–15:00");

    const layoutAfterUndo = layoutDayOccurrences(
      wedAfterUndo.timed,
      conflictsAfterUndo,
    );
    const studyUndo = layoutAfterUndo.find(
      (p) => p.occurrence.itemId === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    const labUndo = layoutAfterUndo.find(
      (p) => p.occurrence.itemId === WEDNESDAY_LAB_ITEM_ID,
    );
    expect(studyUndo?.columnCount).toBe(2);
    expect(labUndo?.columnCount).toBe(2);
  });
});
