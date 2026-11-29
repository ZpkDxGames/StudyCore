import { describe, expect, it } from "vitest";
import {
  calculateOverallAverage,
  calculateSubjectAverage,
  countUngradedAssessments,
  formatGradePtBR,
} from "@/lib/domain";
import type { Assessment, Subject } from "@/types";

const SUBJECTS: Subject[] = [
  { id: "s1", name: "Cálculo", color: "#4F46E5", status: "active" },
  { id: "s2", name: "Física", color: "#0EA5E9", status: "active" },
  { id: "s3", name: "Química", color: "#10B981", status: "active" },
  { id: "s4", name: "História", color: "#64748B", status: "archived" },
];

describe("grades domain", () => {
  it("returns null when subject has no graded assessments and formats as em-dash", () => {
    const assessments: Assessment[] = [
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-10", grade: null, weight: 2 },
      { id: "a2", subjectId: "s1", title: "P2", date: "2026-11-20", grade: null, weight: 3 },
    ];

    const avg = calculateSubjectAverage(assessments, "s1");
    expect(avg).toBeNull();
    expect(formatGradePtBR(avg)).toBe("—");
    expect(countUngradedAssessments(assessments, "s1")).toBe(2);
  });

  it("treats zero as a valid grade distinct from null", () => {
    const assessments: Assessment[] = [
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-10", grade: 0, weight: 2 },
      { id: "a2", subjectId: "s1", title: "P2", date: "2026-11-20", grade: null, weight: 3 },
    ];

    const avg = calculateSubjectAverage(assessments, "s1");
    expect(avg).toBe(0);
    expect(formatGradePtBR(avg)).toBe("0,00");
  });

  it("computes weighted average preserving full precision and rounding only on display", () => {
    const assessments: Assessment[] = [
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-10", grade: 7, weight: 1 },
      { id: "a2", subjectId: "s1", title: "P2", date: "2026-11-20", grade: 8, weight: 2 },
    ];

    // (7*1 + 8*2) / 3 = 23 / 3 = 7.666666...
    const avg = calculateSubjectAverage(assessments, "s1");
    expect(avg).toBeCloseTo(23 / 3, 12);
    expect(formatGradePtBR(avg)).toBe("7,67");
  });

  it("computes overall average using only active subjects with grades and preserves full precision", () => {
    const assessments: Assessment[] = [
      // s1 (active): (7*1 + 8*2)/3 = 23/3
      { id: "a1", subjectId: "s1", title: "P1", date: "2026-11-10", grade: 7, weight: 1 },
      { id: "a2", subjectId: "s1", title: "P2", date: "2026-11-20", grade: 8, weight: 2 },
      // s2 (active): 0 (valid zero average)
      { id: "a3", subjectId: "s2", title: "P1", date: "2026-11-12", grade: 0, weight: 1 },
      // s3 (active): ungraded only -> excluded from overall average
      { id: "a4", subjectId: "s3", title: "P1", date: "2026-11-15", grade: null, weight: 1 },
      // s4 (archived): 10 -> excluded from active overall average
      { id: "a5", subjectId: "s4", title: "P1", date: "2026-10-01", grade: 10, weight: 1 },
    ];

    // Overall = ((23/3) + 0) / 2 = 23 / 6 = 3.833333...
    const overall = calculateOverallAverage(SUBJECTS, assessments);
    expect(overall).toBeCloseTo(23 / 6, 12);
    expect(formatGradePtBR(overall)).toBe("3,83");
  });

  it("formats pt-BR grades with two decimals and normalizes negative zero", () => {
    expect(formatGradePtBR(10)).toBe("10,00");
    expect(formatGradePtBR(8.5)).toBe("8,50");
    expect(formatGradePtBR(-0)).toBe("0,00");
    expect(formatGradePtBR(null)).toBe("—");
  });
});
