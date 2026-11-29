import { describe, expect, it } from "vitest";
import {
  calculatePerformanceGradeData,
  calculateSubjectAcademicSummaries,
  createDemoEnvelope,
  formatStudyDurationPtBR,
  parseOptionalGradeInput,
  parsePositiveWeightInput,
} from "@/lib/domain";
import type { Assessment, Subject } from "@/types";

describe("performance and input parsing helpers", () => {
  it("parses optional grades accepting comma or dot, zero, and empty string while rejecting out-of-range values", () => {
    expect(parseOptionalGradeInput("")).toEqual({ ok: true, value: null });
    expect(parseOptionalGradeInput("   ")).toEqual({ ok: true, value: null });
    expect(parseOptionalGradeInput("0")).toEqual({ ok: true, value: 0 });
    expect(parseOptionalGradeInput("0,00")).toEqual({ ok: true, value: 0 });
    expect(parseOptionalGradeInput("8,5")).toEqual({ ok: true, value: 8.5 });
    expect(parseOptionalGradeInput("9.75")).toEqual({ ok: true, value: 9.75 });
    expect(parseOptionalGradeInput("-1").ok).toBe(false);
    expect(parseOptionalGradeInput("10,1").ok).toBe(false);
    expect(parseOptionalGradeInput("abc").ok).toBe(false);
  });

  it("parses positive weights and rejects zero or negative values", () => {
    expect(parsePositiveWeightInput("1")).toEqual({ ok: true, value: 1 });
    expect(parsePositiveWeightInput("2,5")).toEqual({ ok: true, value: 2.5 });
    expect(parsePositiveWeightInput("0").ok).toBe(false);
    expect(parsePositiveWeightInput("-2").ok).toBe(false);
    expect(parsePositiveWeightInput("").ok).toBe(false);
  });

  it("formats study durations in pt-BR", () => {
    expect(formatStudyDurationPtBR(0)).toBe("0 min");
    expect(formatStudyDurationPtBR(45)).toBe("45 min");
    expect(formatStudyDurationPtBR(60)).toBe("1h");
    expect(formatStudyDurationPtBR(90)).toBe("1h 30min");
  });

  it("separates graded active subjects, ungraded active subjects, and archived history without inventing zeros", () => {
    const subjects: Subject[] = [
      { id: "s1", name: "Com Zero", color: "#4F46E5", status: "active" },
      { id: "s2", name: "Sem Nota", color: "#0EA5E9", status: "active" },
      { id: "s3", name: "Arquivada", color: "#64748B", status: "archived" },
    ];
    const assessments: Assessment[] = [
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-10", grade: 0, weight: 1 },
      { id: "a2", subjectId: "s2", title: "P1", date: "2026-11-12", grade: null, weight: 1 },
      { id: "a3", subjectId: "s3", title: "P1", date: "2026-10-01", grade: 9.5, weight: 1 },
    ];

    const perf = calculatePerformanceGradeData(subjects, assessments);
    expect(perf.gradedActiveSubjects).toHaveLength(1);
    expect(perf.gradedActiveSubjects[0]?.subjectId).toBe("s1");
    expect(perf.gradedActiveSubjects[0]?.average).toBe(0);
    expect(perf.gradedActiveSubjects[0]?.formattedAverage).toBe("0,00");

    expect(perf.ungradedActiveSubjects.map((s) => s.id)).toEqual(["s2"]);
    expect(perf.archivedSubjectsWithGrades.map((s) => s.subjectId)).toEqual(["s3"]);
  });

  it("computes academic summaries per subject matching dashboard and dependency rules", () => {
    const demo = createDemoEnvelope("2026-11-29");
    const summaries = calculateSubjectAcademicSummaries(demo, "2026-11-29");

    expect(summaries).toHaveLength(5);
    const calc = summaries.find((s) => s.subject.name.includes("Cálculo II"));
    expect(calc?.formattedAverage).toBe("7,50");
    expect(calc?.overdueAssignmentsCount).toBe(1);
    expect(calc?.ungradedCount).toBe(1);
    expect(calc?.dependencies.total).toBe(4);
  });
});
