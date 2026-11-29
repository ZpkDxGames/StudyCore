import { describe, expect, it } from "vitest";
import { createDemoEnvelope } from "@/lib/domain";
import { createInitialStudyCoreState, studyCoreReducer } from "@/state";

describe("studyCoreReducer", () => {
  it("creates, archives, restores, and blocks deletion of subjects with dependencies", () => {
    let state = studyCoreReducer(createInitialStudyCoreState(), {
      type: "HYDRATE_SUCCESS",
      envelope: createDemoEnvelope("2026-11-29"),
    });

    const calcId = state.envelope.subjects[0]!.id;
    const beforeCount = state.envelope.subjects.length;

    // Cannot delete subject with linked records
    state = studyCoreReducer(state, { type: "DELETE_SUBJECT", id: calcId });
    expect(state.envelope.subjects).toHaveLength(beforeCount);
    expect(state.lastActionError).toContain("Arquive a disciplina");

    // Archiving preserves linked records
    state = studyCoreReducer(state, { type: "ARCHIVE_SUBJECT", id: calcId });
    expect(state.envelope.subjects.find((s) => s.id === calcId)?.status).toBe("archived");
    expect(state.envelope.assignments.some((a) => a.subjectId === calcId)).toBe(true);

    // Cannot add new assignment to archived subject
    state = studyCoreReducer(state, {
      type: "ADD_ASSIGNMENT",
      id: "new-asg-blocked",
      input: {
        subjectId: calcId,
        title: "Bloqueada",
        dueDate: "2026-12-01",
        priority: "low",
      },
    });
    expect(state.lastActionError).toContain("disciplina ativa");
    expect(state.envelope.assignments.some((a) => a.id === "new-asg-blocked")).toBe(false);

    // Restoring allows new records again
    state = studyCoreReducer(state, { type: "RESTORE_SUBJECT", id: calcId });
    expect(state.envelope.subjects.find((s) => s.id === calcId)?.status).toBe("active");

    // Empty subject can be deleted cleanly
    state = studyCoreReducer(state, {
      type: "ADD_SUBJECT",
      id: "temp-subj",
      input: { name: "Temporária", color: "#4F46E5" },
    });
    expect(state.envelope.subjects.some((s) => s.id === "temp-subj")).toBe(true);

    state = studyCoreReducer(state, { type: "DELETE_SUBJECT", id: "temp-subj" });
    expect(state.envelope.subjects.some((s) => s.id === "temp-subj")).toBe(false);
    expect(state.lastActionError).toBeNull();
  });

  it("preserves existing state on invalid import and replaces on valid import or reset", () => {
    const demo = createDemoEnvelope("2026-11-29");
    let state = studyCoreReducer(createInitialStudyCoreState(), {
      type: "HYDRATE_SUCCESS",
      envelope: demo,
    });

    // Invalid import must leave state intact
    state = studyCoreReducer(state, {
      type: "IMPORT_ENVELOPE",
      payload: { schemaVersion: 1, subjects: "invalid" },
    });
    expect(state.lastActionError).not.toBeNull();
    expect(state.envelope).toEqual(demo);

    // Reset clears data
    state = studyCoreReducer(state, { type: "RESET_ALL_DATA" });
    expect(state.envelope.subjects).toEqual([]);
    expect(state.lastActionError).toBeNull();

    // Valid import restores demo
    state = studyCoreReducer(state, { type: "IMPORT_ENVELOPE", payload: demo });
    expect(state.lastActionError).toBeNull();
    expect(state.envelope).toEqual(demo);

    // LOAD_DEMO_DATA preserves user's selected theme
    state = studyCoreReducer(state, { type: "SET_THEME", theme: "dark" });
    state = studyCoreReducer(state, { type: "LOAD_DEMO_DATA", referenceDate: "2026-11-29" });
    expect(state.envelope.preferences.theme).toBe("dark");
  });
});
