import { describe, expect, it } from "vitest";
import {
  buildCalendarMonthCells,
  calculateDashboardMetrics,
  calculateOverallAverage,
  calculatePerformanceGradeData,
  calculateStudyDistributionBySubject,
  calculateSubjectAverage,
  calculateWeeklyStudyMinutes,
  formatGradePtBR,
  formatSubjectOptionLabel,
  getDaysInMonth,
  getWeekBounds,
  isAssignmentOverdue,
  isValidLocalDate,
  parseOptionalGradeInput,
  parsePositiveWeightInput,
  shiftYearMonth,
} from "@/lib/domain";
import { getCorruptedPayloadFilename } from "@/lib/storage";
import {
  createStudySessionInputSchema,
  validateStudyCoreEnvelope,
} from "@/lib/validation";
import type { StudyCoreEnvelope } from "@/types";
import { CURRENT_SCHEMA_VERSION } from "@/types";

describe("phase 5 domain edge cases & regression guards", () => {
  it("handles leap-year February, non-leap February, month/year transitions, and boundary days without timezone shift", () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(getDaysInMonth(2000, 2)).toBe(29);
    expect(getDaysInMonth(2100, 2)).toBe(28);

    expect(isValidLocalDate("2024-02-29")).toBe(true);
    expect(isValidLocalDate("2026-02-29")).toBe(false);

    expect(shiftYearMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftYearMonth(2027, 1, -1)).toEqual({ year: 2026, month: 12 });

    const envelope: StudyCoreEnvelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      preferences: { theme: "system" },
      subjects: [
        { id: "s1", name: "Cálculo I", color: "#4F46E5", status: "active" },
        { id: "s2", name: "Algoritmos", color: "#64748B", status: "archived" },
      ],
      assignments: [
        {
          id: "a1",
          subjectId: "s1",
          title: "Início bissexto",
          dueDate: "2024-02-01",
          priority: "medium",
          status: "pending",
        },
        {
          id: "a2",
          subjectId: "s2",
          title: "Entrega bissexta arquivada",
          dueDate: "2024-02-29",
          priority: "high",
          status: "pending",
        },
      ],
      assessments: [],
      studySessions: [],
    };

    const feb2024Cells = buildCalendarMonthCells(2024, 2, envelope, "2024-02-15");
    const firstFeb = feb2024Cells.find((c) => c.date === "2024-02-01");
    const leapDay = feb2024Cells.find((c) => c.date === "2024-02-29");
    expect(firstFeb?.assignments.map((item) => item.title)).toEqual(["Início bissexto"]);
    expect(leapDay?.assignments.map((item) => item.title)).toEqual([
      "Entrega bissexta arquivada",
    ]);
    expect(leapDay?.assignments[0]?.isSubjectArchived).toBe(true);
    expect(feb2024Cells.filter((c) => c.isCurrentMonth)).toHaveLength(29);
  });

  it("enforces study session duration bounds (1..1440) and exact Monday-Sunday week boundaries", () => {
    expect(
      createStudySessionInputSchema.safeParse({
        subjectId: "s1",
        date: "2026-11-29",
        durationMinutes: 1,
      }).success,
    ).toBe(true);

    expect(
      createStudySessionInputSchema.safeParse({
        subjectId: "s1",
        date: "2026-11-29",
        durationMinutes: 1440,
      }).success,
    ).toBe(true);

    for (const invalidDuration of [0, -10, 1441, 30.5]) {
      expect(
        createStudySessionInputSchema.safeParse({
          subjectId: "s1",
          date: "2026-11-29",
          durationMinutes: invalidDuration,
        }).success,
      ).toBe(false);
    }

    const sundayBounds = getWeekBounds("2026-11-29");
    expect(sundayBounds.start).toBe("2026-11-23");
    expect(sundayBounds.end).toBe("2026-11-29");

    const mondayBounds = getWeekBounds("2026-11-30");
    expect(mondayBounds.start).toBe("2026-11-30");
    expect(mondayBounds.end).toBe("2026-12-06");

    const sessions = [
      { id: "1", subjectId: "s1", date: "2026-11-22", durationMinutes: 50 },
      { id: "2", subjectId: "s1", date: "2026-11-23", durationMinutes: 30 },
      { id: "3", subjectId: "s1", date: "2026-11-29", durationMinutes: 45 },
      { id: "4", subjectId: "s1", date: "2026-11-30", durationMinutes: 60 },
    ] as const;

    expect(calculateWeeklyStudyMinutes(sessions, "2026-11-29")).toBe(75);
    expect(calculateWeeklyStudyMinutes(sessions, "2026-11-30")).toBe(60);
  });

  it("validates grades, weights, numerical precision preservation, and overdue boundary dates", () => {
    expect(parseOptionalGradeInput("")).toEqual({ ok: true, value: null });
    expect(parseOptionalGradeInput("0")).toEqual({ ok: true, value: 0 });
    expect(parseOptionalGradeInput("10,00")).toEqual({ ok: true, value: 10 });
    expect(parseOptionalGradeInput("-0,1").ok).toBe(false);
    expect(parseOptionalGradeInput("10,01").ok).toBe(false);
    expect(parsePositiveWeightInput("0").ok).toBe(false);
    expect(parsePositiveWeightInput("-1").ok).toBe(false);
    expect(parsePositiveWeightInput("1,5")).toEqual({ ok: true, value: 1.5 });

    // Weighted average 10/3 + 5 = (3.3333... + 5) / 2 = 4.1666... (never rounded before overall mean)
    const subjects = [
      { id: "s1", name: "S1", color: "#4F46E5", status: "active" as const },
      { id: "s2", name: "S2", color: "#0D9488", status: "active" as const },
      { id: "s3", name: "S3", color: "#64748B", status: "archived" as const },
    ];
    const assessments = [
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-01", grade: 10, weight: 1 },
      { id: "a2", subjectId: "s1", title: "P2", date: "2026-11-02", grade: 0, weight: 2 },
      { id: "a3", subjectId: "s2", title: "P1", date: "2026-11-03", grade: 5, weight: 1 },
      { id: "a4", subjectId: "s3", title: "P1", date: "2026-11-04", grade: 10, weight: 1 },
    ];
    expect(calculateSubjectAverage(assessments, "s1")).toBeCloseTo(10 / 3, 12);
    const overall = calculateOverallAverage(subjects, assessments);
    expect(overall).toBeCloseTo((10 / 3 + 5) / 2, 12);
    expect(formatGradePtBR(overall)).toBe("4,17");

    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-28" }, "2026-11-29")).toBe(true);
    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-29" }, "2026-11-29")).toBe(false);
    expect(isAssignmentOverdue({ status: "pending", dueDate: "2026-11-30" }, "2026-11-29")).toBe(false);
  });

  it("avoids duplicate (Arquivada) labels and formats corrupted payload filenames", () => {
    expect(
      formatSubjectOptionLabel({
        name: "Algoritmos I (Arquivada)",
        status: "archived",
      }),
    ).toBe("Algoritmos I (Arquivada)");
    expect(
      formatSubjectOptionLabel({
        name: "Cálculo I",
        status: "archived",
      }),
    ).toBe("Cálculo I (Arquivada)");
    expect(
      formatSubjectOptionLabel({
        name: "Cálculo I",
        status: "active",
      }),
    ).toBe("Cálculo I");
    expect(getCorruptedPayloadFilename("2026-11-29")).toBe(
      "studycore-corrompido-2026-11-29.txt",
    );
  });

  it("rejects duplicate entity IDs and orphan subject references during validation", () => {
    const duplicateSubjectEnvelope = {
      schemaVersion: 1,
      preferences: { theme: "light" },
      subjects: [
        { id: "dup", name: "A", color: "#4F46E5", status: "active" },
        { id: "dup", name: "B", color: "#0D9488", status: "active" },
      ],
      assignments: [],
      assessments: [],
      studySessions: [],
    };
    expect(validateStudyCoreEnvelope(duplicateSubjectEnvelope).ok).toBe(false);

    const orphanEnvelope = {
      schemaVersion: 1,
      preferences: { theme: "light" },
      subjects: [{ id: "s1", name: "A", color: "#4F46E5", status: "active" }],
      assignments: [
        {
          id: "asg1",
          subjectId: "missing-subject",
          title: "Órfã",
          dueDate: "2026-11-29",
          priority: "low",
          status: "pending",
        },
      ],
      assessments: [],
      studySessions: [],
    };
    expect(validateStudyCoreEnvelope(orphanEnvelope).ok).toBe(false);
  });

  it("aggregates larger datasets accurately and without noticeable latency", () => {
    const subjects = Array.from({ length: 40 }, (_, idx) => ({
      id: `sub-${idx}`,
      name: `Disciplina ${idx + 1}`,
      color: "#4F46E5",
      status: idx < 35 ? ("active" as const) : ("archived" as const),
    }));
    const assignments = Array.from({ length: 300 }, (_, idx) => ({
      id: `asg-${idx}`,
      subjectId: `sub-${idx % 40}`,
      title: `Atividade ${idx + 1}`,
      dueDate: idx % 3 === 0 ? "2026-11-25" : "2026-12-05",
      priority: "medium" as const,
      status: idx % 4 === 0 ? ("completed" as const) : ("pending" as const),
    }));
    const assessments = Array.from({ length: 300 }, (_, idx) => ({
      id: `ass-${idx}`,
      subjectId: `sub-${idx % 40}`,
      title: `Avaliação ${idx + 1}`,
      date: "2026-11-20",
      grade: idx >= 40 && idx % 5 === 0 ? null : 8,
      weight: 1,
    }));
    const studySessions = Array.from({ length: 500 }, (_, idx) => ({
      id: `ses-${idx}`,
      subjectId: `sub-${idx % 40}`,
      date: idx % 2 === 0 ? "2026-11-29" : "2026-11-10",
      durationMinutes: 30,
    }));

    const largeEnvelope: StudyCoreEnvelope = {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      preferences: { theme: "dark" },
      subjects,
      assignments,
      assessments,
      studySessions,
    };

    const start = performance.now();
    const dashboard = calculateDashboardMetrics(largeEnvelope, "2026-11-29", 5);
    const gradeData = calculatePerformanceGradeData(subjects, assessments);
    const distribution = calculateStudyDistributionBySubject(subjects, studySessions);
    const elapsedMs = performance.now() - start;

    expect(dashboard.activeSubjectsCount).toBe(35);
    expect(dashboard.archivedSubjectsCount).toBe(5);
    expect(dashboard.weeklyStudyMinutes).toBe(250 * 30);
    expect(dashboard.overallAverage).toBe(8);
    expect(gradeData.gradedActiveSubjects).toHaveLength(35);
    expect(gradeData.archivedSubjectsWithGrades).toHaveLength(5);
    expect(distribution).toHaveLength(40);
    expect(elapsedMs).toBeLessThan(250);
  });
});
