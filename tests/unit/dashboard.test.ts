import { describe, expect, it } from "vitest";
import { calculateDashboardMetrics, createDemoEnvelope } from "@/lib/domain";
import { createEmptyEnvelope } from "@/lib/storage";
import type { StudyCoreEnvelope } from "@/types";

describe("dashboard domain", () => {
  it("returns zeroed metrics and null overallAverage for empty envelope", () => {
    const empty = createEmptyEnvelope();
    const metrics = calculateDashboardMetrics(empty, "2026-11-29");

    expect(metrics).toEqual({
      activeSubjectsCount: 0,
      archivedSubjectsCount: 0,
      pendingAssignmentsCount: 0,
      overdueAssignmentsCount: 0,
      archivedPendingAssignmentsCount: 0,
      upcomingAssignments: [],
      overallAverage: null,
      weeklyStudyMinutes: 0,
    });
  });

  it("excludes archived subjects and their pending assignments from active indicators", () => {
    const envelope: StudyCoreEnvelope = {
      schemaVersion: 1,
      subjects: [
        { id: "s1", name: "Ativa 1", color: "#4F46E5", status: "active" },
        { id: "s2", name: "Arquivada", color: "#64748B", status: "archived" },
      ],
      assignments: [
        {
          id: "a1",
          subjectId: "s1",
          title: "Entrega atrasada",
          dueDate: "2026-11-27",
          priority: "medium",
          status: "pending",
        },
        {
          id: "a2",
          subjectId: "s1",
          title: "Entrega próxima",
          dueDate: "2026-12-01",
          priority: "high",
          status: "pending",
        },
        {
          id: "a3",
          subjectId: "s2",
          title: "Pendente arquivada",
          dueDate: "2026-11-20",
          priority: "high",
          status: "pending",
        },
      ],
      assessments: [
        { id: "ev1", subjectId: "s1", title: "P1", date: "2026-11-20", grade: 8, weight: 1 },
        { id: "ev2", subjectId: "s2", title: "P1", date: "2026-10-01", grade: 10, weight: 1 },
      ],
      studySessions: [
        { id: "st1", subjectId: "s1", date: "2026-11-29", durationMinutes: 50 },
      ],
      preferences: { theme: "system" },
    };

    const metrics = calculateDashboardMetrics(envelope, "2026-11-29");
    expect(metrics.activeSubjectsCount).toBe(1);
    expect(metrics.archivedSubjectsCount).toBe(1);
    expect(metrics.pendingAssignmentsCount).toBe(2);
    expect(metrics.overdueAssignmentsCount).toBe(1);
    expect(metrics.archivedPendingAssignmentsCount).toBe(1);
    expect(metrics.upcomingAssignments.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(metrics.overallAverage).toBe(8);
    expect(metrics.weeklyStudyMinutes).toBe(50);
  });

  it("computes consistent metrics for the fictional demo dataset", () => {
    const demo = createDemoEnvelope("2026-11-29");
    const metrics = calculateDashboardMetrics(demo, "2026-11-29");

    expect(metrics.activeSubjectsCount).toBe(4);
    expect(metrics.archivedSubjectsCount).toBe(1);
    expect(metrics.pendingAssignmentsCount).toBe(3);
    expect(metrics.overdueAssignmentsCount).toBe(1);
    // s1: 7.5, s2: (9 + 0)/2 = 4.5 -> overall = (7.5 + 4.5)/2 = 6.0
    expect(metrics.overallAverage).toBe(6);
    expect(metrics.weeklyStudyMinutes).toBe(270);
  });
});
