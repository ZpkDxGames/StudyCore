import { describe, expect, it } from "vitest";
import {
  calculateDailyStudyBreakdown,
  calculateStudyDistributionBySubject,
  calculateWeeklyStudyMinutes,
} from "@/lib/domain";
import type { StudySession, Subject } from "@/types";

const SUBJECTS: Subject[] = [
  { id: "s1", name: "Cálculo", color: "#4F46E5", status: "active" },
  { id: "s2", name: "Estruturas", color: "#0EA5E9", status: "active" },
  { id: "s3", name: "Algoritmos", color: "#64748B", status: "archived" },
];

const SESSIONS: StudySession[] = [
  // Week 2026-11-23 (Mon) to 2026-11-29 (Sun)
  { id: "st1", subjectId: "s1", date: "2026-11-23", durationMinutes: 60 },
  { id: "st2", subjectId: "s2", date: "2026-11-25", durationMinutes: 90 },
  { id: "st3", subjectId: "s1", date: "2026-11-29", durationMinutes: 30 },
  // Outside current week
  { id: "st4", subjectId: "s3", date: "2026-11-22", durationMinutes: 120 },
  { id: "st5", subjectId: "s2", date: "2026-11-30", durationMinutes: 45 },
];

describe("study domain", () => {
  it("sums weekly minutes strictly within Monday-to-Sunday bounds", () => {
    expect(calculateWeeklyStudyMinutes(SESSIONS, "2026-11-29")).toBe(180);
    expect(calculateWeeklyStudyMinutes(SESSIONS, "2026-11-22")).toBe(120);
  });

  it("builds a 7-day breakdown with zero minutes for unlogged days", () => {
    const breakdown = calculateDailyStudyBreakdown(SESSIONS, "2026-11-29");
    expect(breakdown).toEqual([
      { date: "2026-11-23", weekdayShortLabel: "Seg", totalMinutes: 60 },
      { date: "2026-11-24", weekdayShortLabel: "Ter", totalMinutes: 0 },
      { date: "2026-11-25", weekdayShortLabel: "Qua", totalMinutes: 90 },
      { date: "2026-11-26", weekdayShortLabel: "Qui", totalMinutes: 0 },
      { date: "2026-11-27", weekdayShortLabel: "Sex", totalMinutes: 0 },
      { date: "2026-11-28", weekdayShortLabel: "Sáb", totalMinutes: 0 },
      { date: "2026-11-29", weekdayShortLabel: "Dom", totalMinutes: 30 },
    ]);
  });

  it("computes distribution by subject preserving archived subjects in historical view", () => {
    const allTime = calculateStudyDistributionBySubject(SUBJECTS, SESSIONS);
    expect(allTime).toHaveLength(3);
    expect(allTime[0]?.subjectId).toBe("s2");
    expect(allTime[0]?.totalMinutes).toBe(135);
    const archivedItem = allTime.find((item) => item.subjectId === "s3");
    expect(archivedItem?.isArchived).toBe(true);
    expect(archivedItem?.totalMinutes).toBe(120);

    const totalPercent = allTime.reduce((acc, item) => acc + item.percentage, 0);
    expect(totalPercent).toBeCloseTo(100, 12);
  });
});
