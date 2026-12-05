import { describe, expect, it } from "vitest";
import {
  calculateDailyStudyBreakdown,
  calculateOverallAverage,
  calculatePerformanceGradeData,
  calculateStudyDistributionBySubject,
  calculateSubjectAverage,
  calculateWeeklyStudyMinutes,
  formatGradePtBR,
  getWeekBounds,
} from "@/lib/domain";
import {
  canDeletePreviewSubject,
  FICTIONAL_SESSION_MON_CALC_ID,
  FICTIONAL_SESSION_PREV_MD_ID,
  validatePreviewStudySessionInput,
  validatePreviewSubjectInput,
} from "@/features/scheduler-preview/engine/academic-tools";
import { expandScheduleForDate } from "@/features/scheduler-preview/engine/conflicts";
import {
  buildEffectiveScheduleItems,
  computeAssessmentReminders,
  FICTIONAL_ASSESSMENT_FRIDAY_ID,
  FICTIONAL_ASSESSMENT_NEXT_WEEK_ID,
  FICTIONAL_SUBJECT_BD_ID,
  FICTIONAL_SUBJECT_CALC_ID,
  FICTIONAL_SUBJECT_ED_ID,
  FICTIONAL_SUBJECT_MD_ID,
} from "@/features/scheduler-preview/engine/daily-work";
import { FIXTURE_TODAY } from "@/features/scheduler-preview/engine/fixture";
import {
  createInitialSchedulerState,
  schedulerPreviewReducer,
} from "@/features/scheduler-preview/engine/reducer";
import type {
  PersistedScheduleItem,
  PersistedTimedScheduleItem,
} from "@/features/scheduler-preview/persistence/types";
import type {
  ScheduleItem,
  TimedScheduleItem,
} from "@/features/scheduler-preview/types";

describe("StudyCore 5.0 Slice 06 — Academic Tools pure engine", () => {
  it("propagates subject renames from one authoritative Subject record to Planejar, Atividades, Avaliações, Estudos, and Desempenho", () => {
    let state = createInitialSchedulerState({ fixtureLoaded: true });

    state = schedulerPreviewReducer(state, {
      type: "UPDATE_SUBJECT",
      id: FICTIONAL_SUBJECT_CALC_ID,
      input: { name: "Cálculo II — Turma A" },
    });

    // Planejar: mirrored class titles and study/assessment/deadline subjectLabels all update
    const monday = expandScheduleForDate(state.items, "2026-12-07");
    expect(monday.timed.map((t) => t.title)).toContain("Cálculo II — Turma A");
    expect(monday.timed.map((t) => t.subjectLabel)).toContain(
      "Cálculo II — Turma A",
    );
    expect(monday.allDay.map((d) => d.subjectLabel)).toContain(
      "Cálculo II — Turma A",
    );

    const wednesday = expandScheduleForDate(state.items, FIXTURE_TODAY);
    expect(wednesday.timed.map((t) => t.title)).toContain("Cálculo II — Turma A");
    const wedStudy = wednesday.timed.find(
      (t) => t.itemId === "study-revisao-calculo-wed",
    );
    expect(wedStudy?.subjectLabel).toBe("Cálculo II — Turma A");

    // Avaliações reminders & Estudos distribution & Desempenho grade data reflect the exact renamed subject
    const reminders = computeAssessmentReminders(
      state.assessments,
      state.subjects,
      state.assessmentScheduleMeta,
      FIXTURE_TODAY,
    );
    expect(reminders[0]?.subjectName).toBe("Cálculo II — Turma A");

    const dist = calculateStudyDistributionBySubject(
      state.subjects,
      state.studySessions,
    );
    expect(
      dist.find((d) => d.subjectId === FICTIONAL_SUBJECT_CALC_ID)?.subjectName,
    ).toBe("Cálculo II — Turma A");

    const perf = calculatePerformanceGradeData(state.subjects, state.assessments);
    expect(
      perf.ungradedActiveSubjects.find((s) => s.id === FICTIONAL_SUBJECT_CALC_ID)
        ?.name,
    ).toBe("Cálculo II — Turma A");
  });

  it("blocks deleting referenced subjects (including schedule records), preserves archived history, forbids new archived-subject records, and allows deleting unreferenced subjects", () => {
    let state = createInitialSchedulerState({ fixtureLoaded: true });

    // Referenced subject Cálculo II cannot be deleted (schedule + assignment + assessment + study sessions)
    const calcCheck = canDeletePreviewSubject(FICTIONAL_SUBJECT_CALC_ID, {
      baseScheduleItems: state.baseScheduleItems,
      assignments: state.assignments,
      assessments: state.assessments,
      studySessions: state.studySessions,
    });
    expect(calcCheck.allowed).toBe(false);
    expect(calcCheck.counts.scheduleItems).toBeGreaterThan(0);
    expect(calcCheck.counts.assignments).toBeGreaterThan(0);
    expect(calcCheck.counts.assessments).toBeGreaterThan(0);
    expect(calcCheck.counts.studySessions).toBeGreaterThan(0);
    expect(calcCheck.message).toContain("bloco(s) na agenda");

    // Direct reducer DELETE_SUBJECT refuses to orphan or cascade
    const afterBlockedDelete = schedulerPreviewReducer(state, {
      type: "DELETE_SUBJECT",
      id: FICTIONAL_SUBJECT_CALC_ID,
    });
    expect(afterBlockedDelete.subjects).toHaveLength(state.subjects.length);
    expect(afterBlockedDelete.assignments).toHaveLength(state.assignments.length);
    expect(afterBlockedDelete.assessments).toHaveLength(state.assessments.length);
    expect(afterBlockedDelete.studySessions).toHaveLength(
      state.studySessions.length,
    );

    // Archive Cálculo II: history stays intact, but new assignments/assessments/study sessions are blocked
    state = schedulerPreviewReducer(state, {
      type: "TOGGLE_SUBJECT_ARCHIVE",
      id: FICTIONAL_SUBJECT_CALC_ID,
    });
    expect(
      state.subjects.find((s) => s.id === FICTIONAL_SUBJECT_CALC_ID)?.status,
    ).toBe("archived");

    const prevAsgnLen = state.assignments.length;
    const prevAsmtLen = state.assessments.length;
    const prevSessLen = state.studySessions.length;

    state = schedulerPreviewReducer(state, {
      type: "ADD_ASSIGNMENT",
      id: "asgn-blocked-arch",
      input: {
        subjectId: FICTIONAL_SUBJECT_CALC_ID,
        title: "Bloqueada",
        dueDate: "2026-12-12",
        priority: "medium",
      },
    });
    state = schedulerPreviewReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "asmt-blocked-arch",
      input: {
        subjectId: FICTIONAL_SUBJECT_CALC_ID,
        title: "Prova bloqueada",
        date: "2026-12-12",
        grade: null,
        weight: 1,
      },
    });
    state = schedulerPreviewReducer(state, {
      type: "ADD_STUDY_SESSION",
      id: "sess-blocked-arch",
      input: {
        subjectId: FICTIONAL_SUBJECT_CALC_ID,
        date: "2026-12-09",
        durationMinutes: 40,
      },
    });
    expect(state.assignments).toHaveLength(prevAsgnLen);
    expect(state.assessments).toHaveLength(prevAsmtLen);
    expect(state.studySessions).toHaveLength(prevSessLen);

    // Create a new unreferenced subject (no invented schedule items) -> delete succeeds safely
    const prevBaseLen = state.baseScheduleItems.length;
    state = schedulerPreviewReducer(state, {
      type: "ADD_SUBJECT",
      id: "subj-compiladores",
      input: {
        name: "Compiladores e Linguagens Formais — Turma Especial",
        color: "#0EA5E9",
        teacher: "Prof. Lucas Alves",
        term: "2026.2",
      },
    });
    expect(state.baseScheduleItems).toHaveLength(prevBaseLen);
    const unrefCheck = canDeletePreviewSubject("subj-compiladores", {
      baseScheduleItems: state.baseScheduleItems,
      assignments: state.assignments,
      assessments: state.assessments,
      studySessions: state.studySessions,
    });
    expect(unrefCheck.allowed).toBe(true);
    expect(unrefCheck.counts.total).toBe(0);

    state = schedulerPreviewReducer(state, {
      type: "DELETE_SUBJECT",
      id: "subj-compiladores",
    });
    expect(state.subjects.some((s) => s.id === "subj-compiladores")).toBe(false);
  });

  it("keeps actual study logs separate from planned study blocks, enforces Mon-Sun week boundaries, validates durations, and updates on move/delete", () => {
    let state = createInitialSchedulerState({ fixtureLoaded: true });

    // Initial week Dec 7..Dec 13 has 4 logged sessions = 75 + 90 + 60 + 45 = 270 min (planned study blocks NOT counted)
    expect(calculateWeeklyStudyMinutes(state.studySessions, FIXTURE_TODAY)).toBe(
      270,
    );
    // Prior week Nov 30..Dec 6 contains the 2026-12-04 session (50 min)
    expect(calculateWeeklyStudyMinutes(state.studySessions, "2026-12-04")).toBe(
      50,
    );

    // Validation rejects missing, zero, negative, non-integer, and >1440 durations
    for (const bad of ["", "0", "-30", "45.5", "1441", "abc"]) {
      const res = validatePreviewStudySessionInput(
        {
          subjectId: FICTIONAL_SUBJECT_CALC_ID,
          date: FIXTURE_TODAY,
          durationText: bad,
        },
        state.subjects,
      );
      expect(res.ok).toBe(false);
    }

    // Subject validation rejects empty name
    const badSubject = validatePreviewSubjectInput({
      name: "   ",
      color: "#4F46E5",
    });
    expect(badSubject.ok).toBe(false);

    // Add Sunday Dec 13 session (still inside Mon–Sun week Dec 7..Dec 13) -> 270 + 35 = 305 min
    state = schedulerPreviewReducer(state, {
      type: "ADD_STUDY_SESSION",
      id: "sess-sun-boundary",
      input: {
        subjectId: FICTIONAL_SUBJECT_MD_ID,
        date: "2026-12-13",
        durationMinutes: 35,
        notes: "Fechamento de domingo",
      },
    });
    expect(calculateWeeklyStudyMinutes(state.studySessions, FIXTURE_TODAY)).toBe(
      305,
    );

    // Add Monday Dec 14 session (next week!) -> Dec 7..13 stays 305 min, Dec 14..20 becomes 40 min
    state = schedulerPreviewReducer(state, {
      type: "ADD_STUDY_SESSION",
      id: "sess-next-mon",
      input: {
        subjectId: FICTIONAL_SUBJECT_BD_ID,
        date: "2026-12-14",
        durationMinutes: 40,
      },
    });
    expect(calculateWeeklyStudyMinutes(state.studySessions, FIXTURE_TODAY)).toBe(
      305,
    );
    expect(calculateWeeklyStudyMinutes(state.studySessions, "2026-12-14")).toBe(
      40,
    );

    // Move Monday Dec 7 session (75 min) from Cálculo II to Estruturas de Dados -> distribution updates immediately
    state = schedulerPreviewReducer(state, {
      type: "UPDATE_STUDY_SESSION",
      id: FICTIONAL_SESSION_MON_CALC_ID,
      input: { subjectId: FICTIONAL_SUBJECT_ED_ID },
    });
    const bounds = getWeekBounds(FIXTURE_TODAY);
    const dist = calculateStudyDistributionBySubject(
      state.subjects,
      state.studySessions,
      { start: bounds.start, end: bounds.end },
    );
    expect(
      dist.find((d) => d.subjectId === FICTIONAL_SUBJECT_ED_ID)?.totalMinutes,
    ).toBe(165); // 90 + 75
    expect(
      dist.find((d) => d.subjectId === FICTIONAL_SUBJECT_CALC_ID)?.totalMinutes,
    ).toBe(45);

    // Delete Sunday session -> weekly total drops cleanly back to 270 min
    state = schedulerPreviewReducer(state, {
      type: "DELETE_STUDY_SESSION",
      id: "sess-sun-boundary",
    });
    expect(calculateWeeklyStudyMinutes(state.studySessions, FIXTURE_TODAY)).toBe(
      270,
    );

    // Prior-week session remains intact in archived subject history
    state = schedulerPreviewReducer(state, {
      type: "TOGGLE_SUBJECT_ARCHIVE",
      id: FICTIONAL_SUBJECT_MD_ID,
    });
    expect(
      state.studySessions.some((s) => s.id === FICTIONAL_SESSION_PREV_MD_ID),
    ).toBe(true);
    // Validation allows editing notes/duration on an existing archived-subject session, but rejects creating a new one
    expect(
      validatePreviewStudySessionInput(
        {
          subjectId: FICTIONAL_SUBJECT_MD_ID,
          date: "2026-12-04",
          durationText: "55",
        },
        state.subjects,
        FICTIONAL_SUBJECT_MD_ID,
      ).ok,
    ).toBe(true);
    expect(
      validatePreviewStudySessionInput(
        {
          subjectId: FICTIONAL_SUBJECT_MD_ID,
          date: "2026-12-09",
          durationText: "30",
        },
        state.subjects,
        null,
      ).ok,
    ).toBe(false);
  });

  it("computes exact mixed-weight averages, real grade 0.00 vs ungraded null, active-only overall mean, and weekday study breakdown", () => {
    let state = createInitialSchedulerState({ fixtureLoaded: true });

    // Default fixture before opt-in sample: only Estruturas de Dados has a grade (8.5)
    expect(calculateOverallAverage(state.subjects, state.assessments)).toBe(8.5);
    expect(
      formatGradePtBR(
        calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_CALC_ID),
      ),
    ).toBe("—");

    // Opt in to mixed-weight + real grade zero sample (Nov 2026 past dates)
    state = schedulerPreviewReducer(state, {
      type: "LOAD_GRADED_PERFORMANCE_SAMPLE",
    });
    expect(state.gradedPerformanceSampleLoaded).toBe(true);

    // Reminders on 2026-12-09 remain 100% unchanged!
    const reminders = computeAssessmentReminders(
      state.assessments,
      state.subjects,
      state.assessmentScheduleMeta,
      FIXTURE_TODAY,
    );
    expect(reminders.map((r) => r.assessment.id)).toEqual([
      FICTIONAL_ASSESSMENT_FRIDAY_ID,
      FICTIONAL_ASSESSMENT_NEXT_WEEK_ID,
    ]);

    // Exact mixed-weight averages:
    // Cálculo II: (6 * 1 + 9 * 2) / (1 + 2) = 8.00 (Dec 11 null excluded)
    // Estruturas de Dados: 8.5 * 2 / 2 = 8.50
    // Banco de Dados: 0 * 2 / 2 = 0.00 (real zero grade)
    // Matemática Discreta: null (ungraded)
    expect(
      calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_CALC_ID),
    ).toBeCloseTo(8.0, 10);
    expect(
      calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_ED_ID),
    ).toBeCloseTo(8.5, 10);
    expect(
      calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_BD_ID),
    ).toBe(0);
    expect(
      calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_MD_ID),
    ).toBeNull();
    expect(
      formatGradePtBR(
        calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_BD_ID),
      ),
    ).toBe("0,00");
    expect(
      formatGradePtBR(
        calculateSubjectAverage(state.assessments, FICTIONAL_SUBJECT_MD_ID),
      ),
    ).toBe("—");

    // Overall average across active subjects with grades = (8.0 + 8.5 + 0.0) / 3 = 5.50
    expect(
      calculateOverallAverage(state.subjects, state.assessments),
    ).toBeCloseTo(5.5, 10);

    // Archiving Banco de Dados excludes it from overall average -> (8.0 + 8.5) / 2 = 8.25, while keeping archived history
    state = schedulerPreviewReducer(state, {
      type: "TOGGLE_SUBJECT_ARCHIVE",
      id: FICTIONAL_SUBJECT_BD_ID,
    });
    expect(
      calculateOverallAverage(state.subjects, state.assessments),
    ).toBeCloseTo(8.25, 10);
    const perfData = calculatePerformanceGradeData(
      state.subjects,
      state.assessments,
    );
    expect(perfData.archivedSubjectsWithGrades.map((p) => p.subjectId)).toEqual(
      [FICTIONAL_SUBJECT_BD_ID],
    );
    expect(perfData.ungradedActiveSubjects.map((s) => s.id)).toEqual([
      FICTIONAL_SUBJECT_MD_ID,
    ]);

    // Weekday breakdown matches exact logged study sessions (Mon 75, Tue 90, Wed 60, Thu 45, Fri-Sun 0)
    const breakdown = calculateDailyStudyBreakdown(
      state.studySessions,
      FIXTURE_TODAY,
    );
    expect(breakdown.map((d) => d.totalMinutes)).toEqual([
      75, 90, 60, 45, 0, 0, 0,
    ]);

    // Reset restores clean baseline (sample unloaded, 3 assessments, 5 study sessions)
    state = schedulerPreviewReducer(state, { type: "RESET_FIXTURE" });
    expect(state.gradedPerformanceSampleLoaded).toBe(false);
    expect(state.assessments).toHaveLength(3);
    expect(state.studySessions).toHaveLength(5);
  });

  it("preserves legacy/nullable and absent subjectId schedule items without altering their labels while propagating linked subject renames", () => {
    const state = createInitialSchedulerState({ fixtureLoaded: true });

    // Compile-time & runtime compatibility with PersistedTimedScheduleItem (subjectId: null)
    const legacyNullLinkedItem: PersistedTimedScheduleItem = {
      id: "legacy-null-link",
      title: "Monitoria aberta",
      subjectLabel: "Geral do semestre",
      subjectId: null,
      kind: "study",
      tone: "neutral",
      allDay: false,
      date: "2026-12-09",
      recurrence: null,
      startMinutes: 9 * 60,
      endMinutes: 10 * 60,
      movable: true,
    };

    const unlinkedItem: TimedScheduleItem = {
      id: "unlinked-no-subject",
      title: "Reunião de orientação",
      subjectLabel: "Sem disciplina",
      kind: "study",
      tone: "neutral",
      allDay: false,
      date: "2026-12-09",
      recurrence: null,
      startMinutes: 10 * 60 + 30,
      endMinutes: 11 * 60 + 30,
      movable: true,
    };

    const linkedItem: TimedScheduleItem = {
      id: "linked-calc-class",
      title: "Cálculo II",
      subjectLabel: "Cálculo II",
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      titleMirrorsSubject: true,
      kind: "class",
      tone: "indigo",
      allDay: false,
      date: "2026-12-09",
      recurrence: null,
      startMinutes: 8 * 60,
      endMinutes: 9 * 60,
      movable: false,
    };

    // PersistedScheduleItem[] must remain assignable to ScheduleItem[] (prevents TS2430/TS2345/TS2322 regressions)
    const persistedList: readonly PersistedScheduleItem[] = [
      legacyNullLinkedItem,
    ];
    const asScheduleItems: readonly ScheduleItem[] = persistedList;
    expect(expandScheduleForDate(asScheduleItems, "2026-12-09").timed).toHaveLength(
      1,
    );

    const renamedSubjects = state.subjects.map((subject) =>
      subject.id === FICTIONAL_SUBJECT_CALC_ID
        ? { ...subject, name: "Cálculo II — Renomeada" }
        : subject,
    );

    const projected = buildEffectiveScheduleItems(
      [legacyNullLinkedItem, unlinkedItem, linkedItem],
      renamedSubjects,
      [],
      [],
      {},
    );

    const projectedNull = projected.find((i) => i.id === "legacy-null-link");
    const projectedUnlinked = projected.find(
      (i) => i.id === "unlinked-no-subject",
    );
    const projectedLinked = projected.find((i) => i.id === "linked-calc-class");

    expect(projectedNull?.title).toBe("Monitoria aberta");
    expect(projectedNull?.subjectLabel).toBe("Geral do semestre");
    expect(projectedUnlinked?.title).toBe("Reunião de orientação");
    expect(projectedUnlinked?.subjectLabel).toBe("Sem disciplina");
    expect(projectedLinked?.title).toBe("Cálculo II — Renomeada");
    expect(projectedLinked?.subjectLabel).toBe("Cálculo II — Renomeada");

    // Null/absent items never count as dependencies for any subject
    const unlinkedCheck = canDeletePreviewSubject(FICTIONAL_SUBJECT_MD_ID, {
      baseScheduleItems: [legacyNullLinkedItem, unlinkedItem, linkedItem],
      assignments: [],
      assessments: [],
      studySessions: [],
    });
    expect(unlinkedCheck.allowed).toBe(true);
    expect(unlinkedCheck.counts.scheduleItems).toBe(0);

    const linkedCheck = canDeletePreviewSubject(FICTIONAL_SUBJECT_CALC_ID, {
      baseScheduleItems: [legacyNullLinkedItem, unlinkedItem, linkedItem],
      assignments: [],
      assessments: [],
      studySessions: [],
    });
    expect(linkedCheck.allowed).toBe(false);
    expect(linkedCheck.counts.scheduleItems).toBe(1);
  });
});
