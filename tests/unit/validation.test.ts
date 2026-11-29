import { describe, expect, it } from "vitest";
import { createDemoEnvelope } from "@/lib/domain";
import { validateStudyCoreEnvelope } from "@/lib/validation";

describe("validation schemas", () => {
  it("accepts a valid envelope including zero and null grades", () => {
    const demo = createDemoEnvelope("2026-11-29");
    const result = validateStudyCoreEnvelope(demo);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.summary).toEqual({
        subjectsCount: 5,
        assignmentsCount: 5,
        assessmentsCount: 6,
        studySessionsCount: 4,
      });
    }
  });

  it("rejects unknown schemaVersion, impossible dates, and invalid grades/weights/durations", () => {
    const base = createDemoEnvelope("2026-11-29");

    const wrongVersion = validateStudyCoreEnvelope({ ...base, schemaVersion: 99 });
    expect(wrongVersion.ok).toBe(false);

    const badDate = validateStudyCoreEnvelope({
      ...base,
      assignments: [{ ...base.assignments[0]!, dueDate: "2026-02-30" }],
    });
    expect(badDate.ok).toBe(false);

    const negativeGrade = validateStudyCoreEnvelope({
      ...base,
      assessments: [{ ...base.assessments[0]!, grade: -0.1 }],
    });
    expect(negativeGrade.ok).toBe(false);

    const overTenGrade = validateStudyCoreEnvelope({
      ...base,
      assessments: [{ ...base.assessments[0]!, grade: 10.5 }],
    });
    expect(overTenGrade.ok).toBe(false);

    const zeroWeight = validateStudyCoreEnvelope({
      ...base,
      assessments: [{ ...base.assessments[0]!, weight: 0 }],
    });
    expect(zeroWeight.ok).toBe(false);

    const decimalDuration = validateStudyCoreEnvelope({
      ...base,
      studySessions: [{ ...base.studySessions[0]!, durationMinutes: 45.5 }],
    });
    expect(decimalDuration.ok).toBe(false);

    const zeroDuration = validateStudyCoreEnvelope({
      ...base,
      studySessions: [{ ...base.studySessions[0]!, durationMinutes: 0 }],
    });
    expect(zeroDuration.ok).toBe(false);
  });

  it("rejects invalid colors, extra unknown fields, duplicate IDs, and orphan references", () => {
    const base = createDemoEnvelope("2026-11-29");

    const badColor = validateStudyCoreEnvelope({
      ...base,
      subjects: [{ ...base.subjects[0]!, color: "indigo" }],
    });
    expect(badColor.ok).toBe(false);

    const extraField = validateStudyCoreEnvelope({
      ...base,
      unexpectedKey: true,
    });
    expect(extraField.ok).toBe(false);

    const duplicateSubject = validateStudyCoreEnvelope({
      ...base,
      subjects: [...base.subjects, { ...base.subjects[0]! }],
    });
    expect(duplicateSubject.ok).toBe(false);

    const orphanSession = validateStudyCoreEnvelope({
      ...base,
      studySessions: [{ ...base.studySessions[0]!, subjectId: "non-existent" }],
    });
    expect(orphanSession.ok).toBe(false);
  });
});
