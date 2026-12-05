import { describe, expect, it } from "vitest";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  makeOccurrenceId,
} from "@/features/scheduler-preview/engine/conflicts";
import {
  ASSESSMENT_REMINDER_WINDOW_DAYS,
  buildEffectiveScheduleItems,
  computeAssessmentReminders,
  createFictionalDailyWorkFixture,
  FICTIONAL_ASSESSMENT_FRIDAY_ID,
  FICTIONAL_ASSESSMENT_NEXT_WEEK_ID,
  FICTIONAL_ASSESSMENT_PAST_ID,
  FICTIONAL_ASSIGNMENT_DONE_ID,
  FICTIONAL_ASSIGNMENT_FRIDAY_ID,
  FICTIONAL_ASSIGNMENT_OVERDUE_ID,
  FICTIONAL_SUBJECT_CALC_ID,
  FICTIONAL_SUBJECT_ED_ID,
  filterAndSortAssignments,
  formatReminderTimingPtBR,
  validateDailyAssessmentInput,
  validateDailyAssignmentInput,
} from "@/features/scheduler-preview/engine/daily-work";
import {
  FIXTURE_TODAY,
  WEDNESDAY_LAB_ITEM_ID,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "@/features/scheduler-preview/engine/fixture";
import {
  createInitialSchedulerState,
  schedulerPreviewReducer,
} from "@/features/scheduler-preview/engine/reducer";
import { getWeekDates } from "@/features/scheduler-preview/engine/time";

describe("StudyCore 5.0 Daily Work pure engine", () => {
  it("projects the authoritative fictional fixture onto the approved timetable without duplicating or dropping occurrences", () => {
    const fixture = createFictionalDailyWorkFixture();
    const items = buildEffectiveScheduleItems(
      fixture.baseScheduleItems,
      fixture.subjects,
      fixture.assignments,
      fixture.assessments,
      fixture.assessmentScheduleMeta,
    );

    const weekDates = getWeekDates(FIXTURE_TODAY);
    let timedCount = 0;
    for (const date of weekDates) {
      timedCount += expandScheduleForDate(items, date).timed.length;
    }
    expect(timedCount).toBe(10);

    // Sunday Dec 13 stays completely free
    const sunday = expandScheduleForDate(items, "2026-12-13");
    expect(sunday.timed).toHaveLength(0);
    expect(sunday.allDay).toHaveLength(0);

    // Friday Dec 11 includes both the pending Lista 05 deadline and timed Prova de cálculo
    const friday = expandScheduleForDate(items, "2026-12-11");
    expect(friday.allDay.map((d) => d.title)).toContain("Lista 05");
    expect(friday.timed.map((t) => t.title)).toContain("Prova de cálculo");

    // Completed assignment (Resumo de grafos on Dec 8) is NOT projected as an active pending deadline
    const tuesday = expandScheduleForDate(items, "2026-12-08");
    expect(tuesday.allDay.map((d) => d.title)).not.toContain("Resumo de grafos");

    // Next week Tuesday Dec 15 includes Defesa prática — Lab 3 with zero conflict
    const nextTue = expandScheduleForDate(items, "2026-12-15");
    expect(nextTue.timed.map((t) => t.title)).toContain("Defesa prática — Lab 3");
    expect(detectConflictsForDay(nextTue.timed)).toHaveLength(0);
  });

  it("computes deterministic in-app assessment reminders across multiple anchor dates and window boundaries", () => {
    const fixture = createFictionalDailyWorkFixture();

    // Anchor: fictional today 2026-12-09 (window = 7 days -> 2026-12-09..2026-12-16)
    const dec09 = computeAssessmentReminders(
      fixture.assessments,
      fixture.subjects,
      fixture.assessmentScheduleMeta,
      "2026-12-09",
      ASSESSMENT_REMINDER_WINDOW_DAYS,
    );
    expect(dec09.map((r) => r.assessment.id)).toEqual([
      FICTIONAL_ASSESSMENT_FRIDAY_ID,
      FICTIONAL_ASSESSMENT_NEXT_WEEK_ID,
    ]);
    expect(dec09[0]?.daysUntil).toBe(2);
    expect(formatReminderTimingPtBR(dec09[0]!.daysUntil)).toBe("Em 2 dias");
    expect(dec09[1]?.daysUntil).toBe(6);
    expect(formatReminderTimingPtBR(dec09[1]!.daysUntil)).toBe("Em 6 dias");
    // Past assessment is excluded
    expect(
      dec09.some((r) => r.assessment.id === FICTIONAL_ASSESSMENT_PAST_ID),
    ).toBe(false);

    // Anchor: 2026-12-11 -> Prova de cálculo is Hoje, Defesa prática is Em 4 dias
    const dec11 = computeAssessmentReminders(
      fixture.assessments,
      fixture.subjects,
      fixture.assessmentScheduleMeta,
      "2026-12-11",
    );
    expect(dec11.map((r) => [r.assessment.id, formatReminderTimingPtBR(r.daysUntil)])).toEqual([
      [FICTIONAL_ASSESSMENT_FRIDAY_ID, "Hoje"],
      [FICTIONAL_ASSESSMENT_NEXT_WEEK_ID, "Em 4 dias"],
    ]);

    // Anchor: 2026-12-14 -> Prova de cálculo already passed; Defesa prática is Amanhã
    const dec14 = computeAssessmentReminders(
      fixture.assessments,
      fixture.subjects,
      fixture.assessmentScheduleMeta,
      "2026-12-14",
    );
    expect(dec14).toHaveLength(1);
    expect(dec14[0]?.assessment.id).toBe(FICTIONAL_ASSESSMENT_NEXT_WEEK_ID);
    expect(formatReminderTimingPtBR(dec14[0]!.daysUntil)).toBe("Amanhã");

    // Anchor: 2026-12-16 -> no upcoming assessments in window
    const dec16 = computeAssessmentReminders(
      fixture.assessments,
      fixture.subjects,
      fixture.assessmentScheduleMeta,
      "2026-12-16",
    );
    expect(dec16).toHaveLength(0);

    // Exact 7-day boundary check: +7 included, +8 excluded
    const boundary = computeAssessmentReminders(
      [
        {
          id: "asmt-plus-7",
          subjectId: FICTIONAL_SUBJECT_CALC_ID,
          title: "No limite (+7)",
          date: "2026-12-16",
          grade: null,
          weight: 1,
        },
        {
          id: "asmt-plus-8",
          subjectId: FICTIONAL_SUBJECT_CALC_ID,
          title: "Fora da janela (+8)",
          date: "2026-12-17",
          grade: null,
          weight: 1,
        },
      ],
      fixture.subjects,
      {},
      "2026-12-09",
      7,
    );
    expect(boundary.map((r) => r.assessment.id)).toEqual(["asmt-plus-7"]);
  });

  it("filters and sorts assignments using existing overdue domain logic", () => {
    const fixture = createFictionalDailyWorkFixture();

    const overdue = filterAndSortAssignments(
      fixture.assignments,
      { subjectId: "all", status: "overdue" },
      FIXTURE_TODAY,
    );
    expect(overdue.map((a) => a.id)).toEqual([FICTIONAL_ASSIGNMENT_OVERDUE_ID]);

    const completed = filterAndSortAssignments(
      fixture.assignments,
      { subjectId: "all", status: "completed" },
      FIXTURE_TODAY,
    );
    expect(completed.map((a) => a.id)).toEqual([FICTIONAL_ASSIGNMENT_DONE_ID]);

    const edOnly = filterAndSortAssignments(
      fixture.assignments,
      { subjectId: FICTIONAL_SUBJECT_ED_ID, status: "pending" },
      FIXTURE_TODAY,
    );
    expect(edOnly.map((a) => a.id)).toEqual([FICTIONAL_ASSIGNMENT_FRIDAY_ID]);
  });

  it("validates assignment and assessment inputs through existing Zod schemas and weight parser", () => {
    const badAssignment = validateDailyAssignmentInput({
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "   ",
      dueDate: "2026-13-45",
      priority: "high",
      status: "pending",
    });
    expect(badAssignment.ok).toBe(false);
    if (!badAssignment.ok) {
      expect(badAssignment.errors.title).toBeTruthy();
      expect(badAssignment.errors.dueDate).toBeTruthy();
    }

    const goodAssignment = validateDailyAssignmentInput({
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "  Relatório de laboratório  ",
      dueDate: "2026-12-12",
      priority: "medium",
      status: "pending",
      description: "  Entregar em PDF  ",
    });
    expect(goodAssignment.ok).toBe(true);
    if (goodAssignment.ok) {
      expect(goodAssignment.data.title).toBe("Relatório de laboratório");
      expect(goodAssignment.data.description).toBe("Entregar em PDF");
    }

    const badWeight = validateDailyAssessmentInput({
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Seminário",
      date: "2026-12-12",
      weightText: "0",
      preservedGrade: null,
    });
    expect(badWeight.ok).toBe(false);
    if (!badWeight.ok) {
      expect(badWeight.errors.weight).toBeTruthy();
    }

    const goodAssessment = validateDailyAssessmentInput({
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Prova substitutiva",
      date: "2026-12-14",
      weightText: "2,5",
      preservedGrade: 7.5,
    });
    expect(goodAssessment.ok).toBe(true);
    if (goodAssessment.ok) {
      expect(goodAssessment.data.weight).toBe(2.5);
      expect(goodAssessment.data.grade).toBe(7.5);
    }
  });

  it("keeps single authoritative state synced across assignment CRUD, assessment CRUD, conflict move/undo, reset, and clear", () => {
    // 1. Starts unloaded and empty
    const empty = createInitialSchedulerState();
    expect(empty.fixtureLoaded).toBe(false);
    expect(empty.assignments).toHaveLength(0);
    expect(empty.assessments).toHaveLength(0);
    expect(empty.items).toHaveLength(0);

    // 2. Load fictional scenario
    let state = schedulerPreviewReducer(empty, { type: "LOAD_FICTIONAL_FIXTURE" });
    expect(state.fixtureLoaded).toBe(true);
    expect(state.assignments).toHaveLength(4);
    expect(state.assessments).toHaveLength(3);

    // 3. Create pending assignment on 2026-12-09 -> appears immediately on Wed all-day lane
    state = schedulerPreviewReducer(state, {
      type: "ADD_ASSIGNMENT",
      id: "asgn-new-wed",
      input: {
        subjectId: FICTIONAL_SUBJECT_CALC_ID,
        title: "Exercícios de séries",
        dueDate: "2026-12-09",
        priority: "high",
        status: "pending",
      },
    });
    expect(
      expandScheduleForDate(state.items, "2026-12-09").allDay.map((d) => d.title),
    ).toContain("Exercícios de séries");

    // 4. Edit assignment dueDate to 2026-12-13 -> removed from Dec 9 (zero stale), shown on Dec 13
    state = schedulerPreviewReducer(state, {
      type: "UPDATE_ASSIGNMENT",
      id: "asgn-new-wed",
      input: { title: "Exercícios revisados", dueDate: "2026-12-13" },
    });
    expect(
      expandScheduleForDate(state.items, "2026-12-09").allDay.map((d) => d.title),
    ).not.toContain("Exercícios de séries");
    expect(
      expandScheduleForDate(state.items, "2026-12-13").allDay.map((d) => d.title),
    ).toContain("Exercícios revisados");

    // 5. Complete assignment -> removed from schedule all-day lane cleanly
    state = schedulerPreviewReducer(state, {
      type: "TOGGLE_ASSIGNMENT_STATUS",
      id: "asgn-new-wed",
    });
    expect(
      expandScheduleForDate(state.items, "2026-12-13").allDay.map((d) => d.title),
    ).not.toContain("Exercícios revisados");

    // 6. Reopen assignment -> reappears on Dec 13
    state = schedulerPreviewReducer(state, {
      type: "TOGGLE_ASSIGNMENT_STATUS",
      id: "asgn-new-wed",
    });
    expect(
      expandScheduleForDate(state.items, "2026-12-13").allDay.map((d) => d.title),
    ).toContain("Exercícios revisados");

    // 7. Delete assignment -> gone from assignments and schedule
    state = schedulerPreviewReducer(state, {
      type: "DELETE_ASSIGNMENT",
      id: "asgn-new-wed",
    });
    expect(state.assignments.some((a) => a.id === "asgn-new-wed")).toBe(false);
    expect(
      expandScheduleForDate(state.items, "2026-12-13").allDay,
    ).toHaveLength(0);

    // 8. Add and delete an assessment -> syncs to schedule and reminders cleanly
    state = schedulerPreviewReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "asmt-new-thu",
      input: {
        subjectId: FICTIONAL_SUBJECT_ED_ID,
        title: "Seminário de árvores",
        date: "2026-12-10",
        grade: null,
        weight: 1.5,
      },
      scheduleMeta: null,
    });
    expect(
      expandScheduleForDate(state.items, "2026-12-10").allDay.map((d) => d.title),
    ).toContain("Seminário de árvores");

    // Jump to assessment occurrence switches back to plan on exact date
    const fridayOccId = makeOccurrenceId(FICTIONAL_ASSESSMENT_FRIDAY_ID, "2026-12-11");
    state = schedulerPreviewReducer(state, {
      type: "SET_SECTION",
      section: "assessments",
    });
    expect(state.activeSection).toBe("assessments");
    state = schedulerPreviewReducer(state, {
      type: "JUMP_TO_SCHEDULE_DATE",
      date: "2026-12-11",
      occurrenceId: fridayOccId,
    });
    expect(state.activeSection).toBe("plan");
    expect(state.selectedDate).toBe("2026-12-11");
    expect(state.selectedOccurrenceId).toBe(fridayOccId);

    // Conflict move clears overlap while preserving Daily Work additions
    state = schedulerPreviewReducer(state, {
      type: "SELECT_OCCURRENCE",
      occurrenceId: makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
      date: FIXTURE_TODAY,
    });
    state = schedulerPreviewReducer(state, {
      type: "CONFIRM_RESCHEDULE",
      itemId: WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      proposedStartMinutes: 16 * 60,
      proposedEndMinutes: 17 * 60 + 30,
    });
    expect(
      detectConflictsForDay(expandScheduleForDate(state.items, FIXTURE_TODAY).timed),
    ).toHaveLength(0);
    expect(state.assessments.some((a) => a.id === "asmt-new-thu")).toBe(true);

    // Undo restores the Wednesday conflict while Daily Work additions still survive
    state = schedulerPreviewReducer(state, { type: "UNDO_RESCHEDULE" });
    expect(
      detectConflictsForDay(expandScheduleForDate(state.items, FIXTURE_TODAY).timed),
    ).toHaveLength(1);
    expect(state.assessments.some((a) => a.id === "asmt-new-thu")).toBe(true);

    // Move again, then Reset restores clean initial fixture (removes custom assessment and reinstates conflict)
    state = schedulerPreviewReducer(state, {
      type: "CONFIRM_RESCHEDULE",
      itemId: WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      proposedStartMinutes: 16 * 60,
      proposedEndMinutes: 17 * 60 + 30,
    });
    expect(
      detectConflictsForDay(expandScheduleForDate(state.items, FIXTURE_TODAY).timed),
    ).toHaveLength(0);
    state = schedulerPreviewReducer(state, { type: "RESET_FIXTURE" });
    expect(state.assessments).toHaveLength(3);
    expect(state.assessments.some((a) => a.id === "asmt-new-thu")).toBe(false);
    expect(
      detectConflictsForDay(expandScheduleForDate(state.items, FIXTURE_TODAY).timed),
    ).toHaveLength(1);

    // Clear removes all data cleanly
    state = schedulerPreviewReducer(state, { type: "CLEAR_FIXTURE" });
    expect(state.fixtureLoaded).toBe(false);
    expect(state.assignments).toHaveLength(0);
    expect(state.assessments).toHaveLength(0);
    expect(state.items).toHaveLength(0);
  });
});
