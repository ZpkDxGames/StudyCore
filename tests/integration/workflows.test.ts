// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { calculateDashboardMetrics, formatGradePtBR } from "@/lib/domain";
import {
  exportEnvelopeToJson,
  loadEnvelopeFromStorage,
  parseAndValidateBackupJson,
  saveEnvelopeToStorage,
} from "@/lib/storage";
import { createInitialStudyCoreState, studyCoreReducer } from "@/state";

describe("end-to-end state and persistence workflows", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("runs complete CRUD, grade zero vs ungraded, archiving, persistence reload, and safe backup import/export", () => {
    const today = "2026-11-29";
    let state = studyCoreReducer(createInitialStudyCoreState(), {
      type: "HYDRATE_SUCCESS",
      envelope: loadEnvelopeFromStorage().ok
        ? (loadEnvelopeFromStorage() as { ok: true; envelope: ReturnType<typeof createInitialStudyCoreState>["envelope"] }).envelope
        : createInitialStudyCoreState().envelope,
    });

    // 1. Create two subjects
    state = studyCoreReducer(state, {
      type: "ADD_SUBJECT",
      id: "sub-math",
      input: { name: "Matemática Discreta", color: "#4F46E5", teacher: "Prof. Silva" },
    });
    state = studyCoreReducer(state, {
      type: "ADD_SUBJECT",
      id: "sub-arch",
      input: { name: "Introdução à Computação", color: "#64748B" },
    });

    // 2. Add overdue pending assignment + ungraded & zero-grade assessments + study session
    state = studyCoreReducer(state, {
      type: "ADD_ASSIGNMENT",
      id: "asg-1",
      input: {
        subjectId: "sub-math",
        title: "Lista de Grafos",
        dueDate: "2026-11-27",
        priority: "high",
      },
    });
    state = studyCoreReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "ass-zero",
      input: {
        subjectId: "sub-math",
        title: "Prova 1",
        date: "2026-11-20",
        grade: 0,
        weight: 1,
      },
    });
    state = studyCoreReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "ass-weighted",
      input: {
        subjectId: "sub-math",
        title: "Prova 2",
        date: "2026-11-25",
        grade: 8.5,
        weight: 2,
      },
    });
    state = studyCoreReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "ass-null",
      input: {
        subjectId: "sub-math",
        title: "Prova Substitutiva",
        date: "2026-12-05",
        grade: null,
        weight: 1,
      },
    });
    state = studyCoreReducer(state, {
      type: "ADD_STUDY_SESSION",
      id: "ses-1",
      input: {
        subjectId: "sub-math",
        date: "2026-11-29",
        durationMinutes: 90,
      },
    });

    // Add assessment to second subject then archive it
    state = studyCoreReducer(state, {
      type: "ADD_ASSESSMENT",
      id: "ass-arch",
      input: {
        subjectId: "sub-arch",
        title: "Prova Final",
        date: "2026-11-10",
        grade: 10,
        weight: 1,
      },
    });
    state = studyCoreReducer(state, { type: "ARCHIVE_SUBJECT", id: "sub-arch" });

    // Verify metrics: (0*1 + 8.5*2) / 3 = 17/3 = 5.6666... -> "5,67"
    const metrics = calculateDashboardMetrics(state.envelope, today);
    expect(metrics.activeSubjectsCount).toBe(1);
    expect(metrics.archivedSubjectsCount).toBe(1);
    expect(metrics.overdueAssignmentsCount).toBe(1);
    expect(metrics.weeklyStudyMinutes).toBe(90);
    expect(formatGradePtBR(metrics.overallAverage)).toBe("5,67");

    // 3. Persist and simulate full page reload
    expect(saveEnvelopeToStorage(state.envelope)).toEqual({ ok: true });
    const reloaded = loadEnvelopeFromStorage();
    expect(reloaded.ok).toBe(true);
    if (!reloaded.ok) {
      throw new Error("Expected reloaded storage to be valid");
    }
    expect(reloaded.envelope).toEqual(state.envelope);

    // 4. Export JSON, reject invalid backup without losing data, then import valid backup after reset
    const exportedJson = exportEnvelopeToJson(reloaded.envelope);
    const invalidAttempt = parseAndValidateBackupJson('{"schemaVersion":99}');
    expect(invalidAttempt.ok).toBe(false);

    const stateAfterInvalidImport = studyCoreReducer(state, {
      type: "IMPORT_ENVELOPE",
      payload: { schemaVersion: 99 },
    });
    expect(stateAfterInvalidImport.lastActionError).not.toBeNull();
    expect(stateAfterInvalidImport.envelope).toEqual(state.envelope);

    const resetState = studyCoreReducer(stateAfterInvalidImport, {
      type: "RESET_ALL_DATA",
    });
    expect(resetState.envelope.subjects).toHaveLength(0);

    const validImport = parseAndValidateBackupJson(exportedJson);
    expect(validImport.ok).toBe(true);
    if (validImport.ok) {
      const restoredState = studyCoreReducer(resetState, {
        type: "IMPORT_ENVELOPE",
        payload: validImport.envelope,
      });
      expect(restoredState.envelope).toEqual(state.envelope);
    }
  });
});
