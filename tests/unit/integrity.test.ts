import { describe, expect, it } from "vitest";
import {
  canDeleteSubject,
  getSubjectDependencyCounts,
  validateEnvelopeIntegrity,
} from "@/lib/domain";
import type { StudyCoreEnvelope } from "@/types";

function buildBaseEnvelope(): StudyCoreEnvelope {
  return {
    schemaVersion: 1,
    subjects: [
      { id: "s1", name: "Disciplina A", color: "#4F46E5", status: "active" },
      { id: "s2", name: "Disciplina B", color: "#0EA5E9", status: "active" },
    ],
    assignments: [
      {
        id: "asg1",
        subjectId: "s1",
        title: "Lista 1",
        dueDate: "2026-11-30",
        priority: "medium",
        status: "pending",
      },
    ],
    assessments: [
      {
        id: "ass1",
        subjectId: "s1",
        title: "Prova 1",
        date: "2026-11-25",
        grade: 8,
        weight: 1,
      },
    ],
    studySessions: [
      {
        id: "ses1",
        subjectId: "s1",
        date: "2026-11-29",
        durationMinutes: 60,
      },
    ],
    preferences: { theme: "system" },
  };
}

describe("integrity domain", () => {
  it("blocks subject deletion when dependent records exist and allows when empty", () => {
    const env = buildBaseEnvelope();

    expect(getSubjectDependencyCounts("s1", env)).toEqual({
      assignments: 1,
      assessments: 1,
      studySessions: 1,
      total: 3,
    });
    const blocked = canDeleteSubject("s1", env);
    expect(blocked.allowed).toBe(false);
    expect(blocked.message).toContain("Arquive a disciplina");

    const allowed = canDeleteSubject("s2", env);
    expect(allowed.allowed).toBe(true);
    expect(allowed.message).toBeNull();
  });

  it("detects duplicate IDs and orphan subjectId references in envelope", () => {
    const env = buildBaseEnvelope();
    expect(validateEnvelopeIntegrity(env)).toEqual([]);

    const duplicated: StudyCoreEnvelope = {
      ...env,
      subjects: [...env.subjects, { id: "s1", name: "Duplicada", color: "#000000", status: "active" }],
    };
    expect(validateEnvelopeIntegrity(duplicated).some((e) => e.includes("ID duplicado"))).toBe(true);

    const orphan: StudyCoreEnvelope = {
      ...env,
      assessments: [
        ...env.assessments,
        {
          id: "ass-orphan",
          subjectId: "missing-subject",
          title: "Órfã",
          date: "2026-11-29",
          grade: 7,
          weight: 1,
        },
      ],
    };
    expect(
      validateEnvelopeIntegrity(orphan).some((e) => e.includes("disciplina inexistente")),
    ).toBe(true);
  });
});
