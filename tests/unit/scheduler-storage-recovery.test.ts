import { describe, expect, it } from "vitest";
import {
  applyRestorePlan,
  createEmptyScheduleEnvelope,
  createFictionalLegacyEnvelope,
  createFictionalScheduleEnvelope,
  createRestorePlan,
  exportFullBackupV5,
  FaultInjectableStorageAdapter,
  FICTIONAL_SUBJECT_IDS,
  InMemoryStorageAdapter,
  inspectRecoveryJournal,
  loadScheduleEnvelope,
  parseBackupPayload,
  readRawLegacySnapshot,
  recoverInterruptedRestore,
  saveScheduleEnvelope,
  STUDYCORE_RECOVERY_JOURNAL_KEY,
  STUDYCORE_SCHEDULE_STORAGE_KEY,
  WEDNESDAY_LAB_ITEM_ID,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "@/features/scheduler-preview/persistence";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";
import { STUDYCORE_STORAGE_KEY } from "@/types";

const FIXED_NOW = "2026-12-09T15:30:00.000Z";

describe("StudyCore 5.0 local schedule storage (isolated adapters)", () => {
  it("loads empty storage cleanly with zero auto-seeded demo data and zero writes", () => {
    const adapter = new InMemoryStorageAdapter();
    const result = loadScheduleEnvelope(adapter, { emptyUpdatedAt: FIXED_NOW });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.isEmpty).toBe(true);
    expect(result.rawPayload).toBeNull();
    expect(result.envelope.items).toHaveLength(0);
    expect(result.envelope.timezone).toBe("America/Sao_Paulo");
    expect(result.envelope.timeFormat).toBe("24h");
    expect(adapter.getWriteCount()).toBe(0);
  });

  it("saves and reopens the schedule preserving stable IDs, moved study block, and byte-for-byte legacy studycore:v1", () => {
    const adapter = new InMemoryStorageAdapter();
    const legacyRawBefore = JSON.stringify(createFictionalLegacyEnvelope(), null, 2);
    adapter.seedRaw(STUDYCORE_STORAGE_KEY, legacyRawBefore);

    const movedSchedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
    });
    const saveResult = saveScheduleEnvelope(movedSchedule, adapter);
    expect(saveResult.ok).toBe(true);

    const reopened = loadScheduleEnvelope(adapter);
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) return;
    expect(reopened.isEmpty).toBe(false);
    expect(reopened.envelope).toEqual(movedSchedule);

    const movedBlock = reopened.envelope.items.find(
      (item) => item.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    const recurringLab = reopened.envelope.items.find(
      (item) => item.id === WEDNESDAY_LAB_ITEM_ID,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.startMinutes : null).toBe(
      16 * 60,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.endMinutes : null).toBe(
      17 * 60 + 30,
    );
    expect(
      recurringLab && !recurringLab.allDay ? recurringLab.recurrence?.weekday : null,
    ).toBe(3);

    // Legacy studycore:v1 remains untouched byte-for-byte
    const legacyAfter = readRawLegacySnapshot(adapter);
    expect(legacyAfter.ok).toBe(true);
    if (legacyAfter.ok) {
      expect(legacyAfter.rawPayload).toBe(legacyRawBefore);
    }
  });

  it("never overwrites or mutates corrupted JSON or unsupported schedule schema versions on load", () => {
    const corruptedAdapter = new InMemoryStorageAdapter();
    const rawCorrupted = "{not-valid-json";
    corruptedAdapter.seedRaw(STUDYCORE_SCHEDULE_STORAGE_KEY, rawCorrupted);

    const corruptedResult = loadScheduleEnvelope(corruptedAdapter);
    expect(corruptedResult.ok).toBe(false);
    if (!corruptedResult.ok) {
      expect(corruptedResult.reason).toBe("corrupted");
      expect(corruptedResult.rawPayload).toBe(rawCorrupted);
    }
    expect(corruptedAdapter.getRaw(STUDYCORE_SCHEDULE_STORAGE_KEY)).toBe(
      rawCorrupted,
    );
    expect(corruptedAdapter.getWriteCount()).toBe(0);

    const futureAdapter = new InMemoryStorageAdapter();
    const rawFuture = JSON.stringify({
      schemaVersion: 99,
      timezone: "America/Sao_Paulo",
      timeFormat: "24h",
      updatedAt: FIXED_NOW,
      items: [],
    });
    futureAdapter.seedRaw(STUDYCORE_SCHEDULE_STORAGE_KEY, rawFuture);

    const futureResult = loadScheduleEnvelope(futureAdapter);
    expect(futureResult.ok).toBe(false);
    if (!futureResult.ok) {
      expect(futureResult.reason).toBe("unsupported-version");
      expect(futureResult.foundVersion).toBe(99);
      expect(futureResult.rawPayload).toBe(rawFuture);
    }
    expect(futureAdapter.getRaw(STUDYCORE_SCHEDULE_STORAGE_KEY)).toBe(rawFuture);
    expect(futureAdapter.getWriteCount()).toBe(0);
  });

  it("surfaces unavailable and quota-exceeded save failures distinctly while leaving pre-failure values untouched", () => {
    const scheduleA = createFictionalScheduleEnvelope({
      updatedAt: "2026-12-09T10:00:00.000Z",
      moveWednesdayStudyBlock: false,
    });
    const scheduleB = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
    });

    const adapter = new FaultInjectableStorageAdapter();
    expect(saveScheduleEnvelope(scheduleA, adapter).ok).toBe(true);
    const snapshotBefore = adapter.snapshot();

    // QuotaExceededError
    adapter.addFault({
      operation: "setItem",
      key: STUDYCORE_SCHEDULE_STORAGE_KEY,
      fault: "quota-exceeded",
      once: true,
    });
    const quotaResult = saveScheduleEnvelope(scheduleB, adapter);
    expect(quotaResult.ok).toBe(false);
    if (!quotaResult.ok) {
      expect(quotaResult.reason).toBe("quota-exceeded");
    }
    expect(adapter.snapshot()).toEqual(snapshotBefore);

    // Unavailable (SecurityError)
    adapter.addFault({
      operation: "setItem",
      key: STUDYCORE_SCHEDULE_STORAGE_KEY,
      fault: "unavailable",
      once: true,
    });
    const unavailableResult = saveScheduleEnvelope(scheduleB, adapter);
    expect(unavailableResult.ok).toBe(false);
    if (!unavailableResult.ok) {
      expect(unavailableResult.reason).toBe("unavailable");
    }
    expect(adapter.snapshot()).toEqual(snapshotBefore);
  });
});

describe("StudyCore 5.0 full backup export, legacy v1 import, and validation", () => {
  it("completes full export -> restore -> export round-trip in a fresh fixture with exact fidelity", () => {
    const legacy = createFictionalLegacyEnvelope("2026-12-09");
    const schedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
    });

    const exported1 = exportFullBackupV5(
      legacy,
      schedule,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW, dateStamp: "2026-12-09" },
    );
    expect(exported1.ok).toBe(true);
    if (!exported1.ok) return;
    expect(exported1.filename).toBe("studycore-backup-5.0-2026-12-09.json");

    // Restore into a completely fresh empty storage adapter
    const freshAdapter = new InMemoryStorageAdapter();
    const planResult = createRestorePlan(
      exported1.json,
      freshAdapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;
    expect(planResult.plan.backupKind).toBe("full-v5");
    expect(planResult.plan.mode).toBe("full-v5-replace-both");
    expect(planResult.plan.status).toBe("ready");
    expect(planResult.plan.referenceIssues).toHaveLength(0);
    // Plan creation is strictly non-mutating
    expect(freshAdapter.getWriteCount()).toBe(0);

    const applyResult = applyRestorePlan(planResult.plan, freshAdapter, {
      nowIso: FIXED_NOW,
    });
    expect(applyResult.ok).toBe(true);
    expect(freshAdapter.getRaw(STUDYCORE_RECOVERY_JOURNAL_KEY)).toBeNull();

    const restoredLegacyRaw = readRawLegacySnapshot(freshAdapter);
    const restoredSchedule = loadScheduleEnvelope(freshAdapter);
    expect(restoredLegacyRaw.ok).toBe(true);
    expect(restoredSchedule.ok).toBe(true);
    if (!restoredLegacyRaw.ok || !restoredSchedule.ok) return;

    const restoredLegacyParsed = JSON.parse(restoredLegacyRaw.rawPayload!);
    const exported2 = exportFullBackupV5(
      restoredLegacyParsed,
      restoredSchedule.envelope,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW, dateStamp: "2026-12-09" },
    );
    expect(exported2.ok).toBe(true);
    if (!exported2.ok) return;
    expect(exported2.json).toBe(exported1.json);
  });

  it("imports legacy-only v1 backup while preserving existing schedule untouched and keeping academic fidelity", () => {
    const adapter = new InMemoryStorageAdapter();
    const existingSchedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
    });
    expect(saveScheduleEnvelope(existingSchedule, adapter).ok).toBe(true);
    const scheduleRawBefore = adapter.getRaw(STUDYCORE_SCHEDULE_STORAGE_KEY);

    const incomingLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const legacyBackupJson = JSON.stringify(incomingLegacy, null, 2);

    const planResult = createRestorePlan(
      legacyBackupJson,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;
    expect(planResult.plan.backupKind).toBe("legacy-v1");
    expect(planResult.plan.mode).toBe("legacy-only-preserve-schedule");
    expect(planResult.plan.scheduleAction).toBe("preserve-existing");
    expect(planResult.plan.status).toBe("ready");
    expect(planResult.plan.referenceIssues).toHaveLength(0);

    const applyResult = applyRestorePlan(planResult.plan, adapter, {
      nowIso: FIXED_NOW,
    });
    expect(applyResult.ok).toBe(true);
    if (applyResult.ok) {
      expect(applyResult.preservedScheduleUntouched).toBe(true);
    }

    // Existing schedule byte-for-byte unchanged
    expect(adapter.getRaw(STUDYCORE_SCHEDULE_STORAGE_KEY)).toBe(scheduleRawBefore);

    // Academic data restored with full fidelity (including zero/null grades and archived subjects)
    const storedLegacy = JSON.parse(adapter.getRaw(STUDYCORE_STORAGE_KEY)!);
    expect(storedLegacy).toEqual(incomingLegacy);
  });

  it("surfaces dangling course references on legacy-only import without silently discarding, remapping, or merging", () => {
    const adapter = new InMemoryStorageAdapter();
    const existingSchedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      linkSubjectIds: true,
    });
    expect(saveScheduleEnvelope(existingSchedule, adapter).ok).toBe(true);
    const snapshotBefore = adapter.snapshot();

    // Legacy backup that lacks the Databases subject referenced by Laboratório de dados
    const baseLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const trimmedLegacy = {
      ...baseLegacy,
      subjects: baseLegacy.subjects.filter(
        (s) => s.id !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      assignments: baseLegacy.assignments.filter(
        (a) => a.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      assessments: baseLegacy.assessments.filter(
        (a) => a.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      studySessions: baseLegacy.studySessions.filter(
        (s) => s.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
    };

    const planResult = createRestorePlan(
      JSON.stringify(trimmedLegacy),
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;

    expect(planResult.plan.status).toBe("pending-review-required");
    expect(planResult.plan.referenceIssues).toEqual([
      {
        scheduleItemId: WEDNESDAY_LAB_ITEM_ID,
        scheduleItemTitle: "Laboratório de dados",
        missingSubjectId: FICTIONAL_SUBJECT_IDS.databases,
        source: "preserved-existing-schedule",
      },
    ]);

    // Refuses to apply without explicit acknowledgement; storage completely untouched
    const blockedApply = applyRestorePlan(planResult.plan, adapter);
    expect(blockedApply.ok).toBe(false);
    if (!blockedApply.ok) {
      expect(blockedApply.reason).toBe("unacknowledged-reference-issues");
      expect(blockedApply.recoveryState).toBe("untouched");
    }
    expect(adapter.snapshot()).toEqual(snapshotBefore);
  });

  it("rejects malformed JSON, invalid dates/times, duplicate IDs, and mixed-version payloads completely", () => {
    const legacy = createFictionalLegacyEnvelope("2026-12-09");
    const validSchedule = createFictionalScheduleEnvelope({ updatedAt: FIXED_NOW });

    // 1. Malformed JSON
    const badJson = parseBackupPayload("{broken", DEFAULT_LEGACY_ENVELOPE_VALIDATOR);
    expect(badJson.ok).toBe(false);
    if (!badJson.ok) expect(badJson.reason).toBe("invalid-json");

    // 2. Invalid calendar date (2026-02-30) in schedule
    const badDateBackup = {
      backupFormat: "studycore-full-backup",
      backupFormatVersion: 5,
      exportedAt: FIXED_NOW,
      legacy,
      schedule: {
        ...validSchedule,
        items: [
          {
            id: "bad-date-study",
            title: "Estudo inválido",
            subjectLabel: "Cálculo II",
            kind: "study",
            tone: "sage",
            allDay: false,
            date: "2026-02-30",
            recurrence: null,
            startMinutes: 600,
            endMinutes: 660,
            movable: true,
          },
        ],
      },
    };
    const badDateRes = parseBackupPayload(
      JSON.stringify(badDateBackup),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    expect(badDateRes.ok).toBe(false);
    if (!badDateRes.ok) expect(badDateRes.reason).toBe("invalid-schedule");

    // 3. Invalid times (start >= end and > 1440)
    const badTimeBackup = {
      backupFormat: "studycore-full-backup",
      backupFormatVersion: 5,
      exportedAt: FIXED_NOW,
      legacy,
      schedule: {
        ...validSchedule,
        items: [
          {
            id: "bad-time-study",
            title: "Horário invertido",
            subjectLabel: "Cálculo II",
            kind: "study",
            tone: "sage",
            allDay: false,
            date: "2026-12-09",
            recurrence: null,
            startMinutes: 960,
            endMinutes: 900,
            movable: true,
          },
          {
            id: "overflow-time-study",
            title: "Passa de 24h",
            subjectLabel: "Cálculo II",
            kind: "study",
            tone: "sage",
            allDay: false,
            date: "2026-12-09",
            recurrence: null,
            startMinutes: 1400,
            endMinutes: 1500,
            movable: true,
          },
        ],
      },
    };
    const badTimeRes = parseBackupPayload(
      JSON.stringify(badTimeBackup),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    expect(badTimeRes.ok).toBe(false);
    if (!badTimeRes.ok) expect(badTimeRes.reason).toBe("invalid-schedule");

    // 4. Mixed-version hybrid: legacy root schemaVersion:1 smuggling a schedule section
    const mixedHybrid = {
      ...legacy,
      schedule: validSchedule,
    };
    const mixedHybridRes = parseBackupPayload(
      JSON.stringify(mixedHybrid),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    expect(mixedHybridRes.ok).toBe(false);
    if (!mixedHybridRes.ok) expect(mixedHybridRes.reason).toBe("mixed-version");

    // 5. Mixed-version full backup: backupFormatVersion 5 with schedule schemaVersion 2
    const mixedNested = {
      backupFormat: "studycore-full-backup",
      backupFormatVersion: 5,
      exportedAt: FIXED_NOW,
      legacy,
      schedule: {
        ...validSchedule,
        schemaVersion: 2,
      },
    };
    const mixedNestedRes = parseBackupPayload(
      JSON.stringify(mixedNested),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    expect(mixedNestedRes.ok).toBe(false);
    if (!mixedNestedRes.ok) expect(mixedNestedRes.reason).toBe("mixed-version");
  });
});

describe("StudyCore 5.0 stale plans and two-store partial-write recovery", () => {
  it("rejects stale restore plans when either store changes between preview and apply", () => {
    const adapter = new InMemoryStorageAdapter();
    const initialLegacy = createFictionalLegacyEnvelope("2026-12-01");
    const initialSchedule = createEmptyScheduleEnvelope("2026-12-01T10:00:00.000Z");
    adapter.seedRaw(STUDYCORE_STORAGE_KEY, JSON.stringify(initialLegacy));
    adapter.seedRaw(STUDYCORE_SCHEDULE_STORAGE_KEY, JSON.stringify(initialSchedule));

    const incomingExport = exportFullBackupV5(
      createFictionalLegacyEnvelope("2026-12-09"),
      createFictionalScheduleEnvelope({ updatedAt: FIXED_NOW }),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW },
    );
    expect(incomingExport.ok).toBe(true);
    if (!incomingExport.ok) return;

    const planResult = createRestorePlan(
      incomingExport.json,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;

    // Simulate concurrent edit (e.g. another tab updates schedule before confirm)
    const concurrentSchedule = createFictionalScheduleEnvelope({
      updatedAt: "2026-12-09T16:00:00.000Z",
      moveWednesdayStudyBlock: true,
    });
    expect(saveScheduleEnvelope(concurrentSchedule, adapter).ok).toBe(true);
    const snapshotAfterConcurrentEdit = adapter.snapshot();
    adapter.clearMutationLog();

    const applyResult = applyRestorePlan(planResult.plan, adapter, {
      nowIso: FIXED_NOW,
    });
    expect(applyResult.ok).toBe(false);
    if (!applyResult.ok) {
      expect(applyResult.reason).toBe("stale-plan");
      expect(applyResult.recoveryState).toBe("untouched");
    }
    expect(adapter.getWriteCount()).toBe(0);
    expect(adapter.snapshot()).toEqual(snapshotAfterConcurrentEdit);
  });

  it("rolls back studycore:v1 byte-for-byte when the second write (studycore:schedule:v1) hits QuotaExceededError", () => {
    const adapter = new FaultInjectableStorageAdapter();
    const originalLegacyRaw = JSON.stringify(
      createFictionalLegacyEnvelope("2026-11-29"),
    );
    const originalScheduleRaw = JSON.stringify(
      createFictionalScheduleEnvelope({
        updatedAt: "2026-11-29T10:00:00.000Z",
        moveWednesdayStudyBlock: false,
      }),
    );
    adapter.seedRaw(STUDYCORE_STORAGE_KEY, originalLegacyRaw);
    adapter.seedRaw(STUDYCORE_SCHEDULE_STORAGE_KEY, originalScheduleRaw);
    const preFailureSnapshot = adapter.snapshot();

    const incomingBackup = exportFullBackupV5(
      createFictionalLegacyEnvelope("2026-12-09"),
      createFictionalScheduleEnvelope({
        updatedAt: FIXED_NOW,
        moveWednesdayStudyBlock: true,
      }),
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW },
    );
    expect(incomingBackup.ok).toBe(true);
    if (!incomingBackup.ok) return;

    const planResult = createRestorePlan(
      incomingBackup.json,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;

    // Inject quota failure on the 2nd store write (studycore:schedule:v1)
    adapter.addFault({
      operation: "setItem",
      key: STUDYCORE_SCHEDULE_STORAGE_KEY,
      fault: "quota-exceeded",
      once: true,
    });

    const applyResult = applyRestorePlan(planResult.plan, adapter, {
      nowIso: FIXED_NOW,
    });
    expect(applyResult.ok).toBe(false);
    if (!applyResult.ok) {
      expect(applyResult.reason).toBe("quota-exceeded");
      expect(applyResult.recoveryState).toBe("rolled-back");
      expect(applyResult.journalPreserved).toBe(false);
    }

    // Both keys match exact pre-failure snapshots byte-for-byte, and journal is cleared
    expect(adapter.snapshot()).toEqual(preFailureSnapshot);
    expect(adapter.getRaw(STUDYCORE_STORAGE_KEY)).toBe(originalLegacyRaw);
    expect(adapter.getRaw(STUDYCORE_SCHEDULE_STORAGE_KEY)).toBe(originalScheduleRaw);
    expect(adapter.getRaw(STUDYCORE_RECOVERY_JOURNAL_KEY)).toBeNull();
  });

  it("preserves recovery journal on double fault (partial write + failed rollback) and recovers cleanly via rollback or complete", () => {
    const adapter = new FaultInjectableStorageAdapter();
    const originalLegacyRaw = JSON.stringify(
      createFictionalLegacyEnvelope("2026-11-29"),
    );
    const originalScheduleRaw = JSON.stringify(
      createFictionalScheduleEnvelope({
        updatedAt: "2026-11-29T10:00:00.000Z",
        moveWednesdayStudyBlock: false,
      }),
    );
    adapter.seedRaw(STUDYCORE_STORAGE_KEY, originalLegacyRaw);
    adapter.seedRaw(STUDYCORE_SCHEDULE_STORAGE_KEY, originalScheduleRaw);
    const preFailureSnapshot = adapter.snapshot();

    const targetLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const targetSchedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
    });
    const incomingBackup = exportFullBackupV5(
      targetLegacy,
      targetSchedule,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW },
    );
    expect(incomingBackup.ok).toBe(true);
    if (!incomingBackup.ok) return;

    const planResult = createRestorePlan(
      incomingBackup.json,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planResult.ok).toBe(true);
    if (!planResult.ok) return;

    // Double fault: 2nd store write fails AND rollback of studycore:v1 (2nd setItem on legacyKey) fails
    adapter.addFault({
      operation: "setItem",
      key: STUDYCORE_SCHEDULE_STORAGE_KEY,
      fault: "quota-exceeded",
      once: true,
    });
    adapter.addFault({
      operation: "setItem",
      key: STUDYCORE_STORAGE_KEY,
      onMatchCall: 2,
      fault: "unavailable",
      once: true,
    });

    const partialResult = applyRestorePlan(planResult.plan, adapter, {
      nowIso: FIXED_NOW,
    });
    expect(partialResult.ok).toBe(false);
    if (!partialResult.ok) {
      expect(partialResult.reason).toBe("partial-write-recovery-required");
      expect(partialResult.recoveryState).toBe("pending-recovery");
      expect(partialResult.journalPreserved).toBe(true);
    }

    // Journal is preserved and blocks any new restore plan until resolved
    const inspected = inspectRecoveryJournal(adapter);
    expect(inspected.ok).toBe(true);
    if (inspected.ok) {
      expect(inspected.journal?.planId).toBe(planResult.plan.planId);
      expect(inspected.journal?.previousLegacyRaw).toBe(originalLegacyRaw);
      expect(inspected.journal?.previousScheduleRaw).toBe(originalScheduleRaw);
    }

    const blockedPlan = createRestorePlan(
      incomingBackup.json,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(blockedPlan.ok).toBe(true);
    if (blockedPlan.ok) {
      expect(blockedPlan.plan.status).toBe("blocked-pending-recovery");
    }

    // Recover via explicit rollback -> exact byte-for-byte pre-failure snapshot restored
    adapter.clearFaults();
    const rollbackRes = recoverInterruptedRestore(adapter, "rollback");
    expect(rollbackRes.ok).toBe(true);
    if (rollbackRes.ok) {
      expect(rollbackRes.action).toBe("rolled-back");
    }
    expect(adapter.snapshot()).toEqual(preFailureSnapshot);
    expect(adapter.getRaw(STUDYCORE_RECOVERY_JOURNAL_KEY)).toBeNull();
  });

  it("surfaces dangling course references inside a full-v5 backup and preserves corrupted recovery journals without silent deletion", () => {
    const adapter = new InMemoryStorageAdapter();
    const fullLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const schedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      linkSubjectIds: true,
    });
    const legacyWithoutDb = {
      ...fullLegacy,
      subjects: fullLegacy.subjects.filter(
        (s) => s.id !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      assignments: fullLegacy.assignments.filter(
        (a) => a.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      assessments: fullLegacy.assessments.filter(
        (a) => a.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
      studySessions: fullLegacy.studySessions.filter(
        (s) => s.subjectId !== FICTIONAL_SUBJECT_IDS.databases,
      ),
    };
    const exported = exportFullBackupV5(
      legacyWithoutDb,
      schedule,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { exportedAt: FIXED_NOW },
    );
    expect(exported.ok).toBe(true);
    if (!exported.ok) return;

    const planRes = createRestorePlan(
      exported.json,
      adapter,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      { nowIso: FIXED_NOW },
    );
    expect(planRes.ok).toBe(true);
    if (!planRes.ok) return;
    expect(planRes.plan.status).toBe("pending-review-required");
    expect(planRes.plan.referenceIssues).toEqual([
      {
        scheduleItemId: WEDNESDAY_LAB_ITEM_ID,
        scheduleItemTitle: "Laboratório de dados",
        missingSubjectId: FICTIONAL_SUBJECT_IDS.databases,
        source: "incoming-backup-schedule",
      },
    ]);

    // Corrupted recovery journal is surfaced and never deleted silently
    const corruptedJournalRaw = "{corrupted-journal";
    adapter.seedRaw(STUDYCORE_RECOVERY_JOURNAL_KEY, corruptedJournalRaw);
    const recRes = recoverInterruptedRestore(adapter, "rollback");
    expect(recRes.ok).toBe(false);
    if (!recRes.ok) {
      expect(recRes.reason).toBe("journal-corrupted");
    }
    expect(adapter.getRaw(STUDYCORE_RECOVERY_JOURNAL_KEY)).toBe(
      corruptedJournalRaw,
    );
  });
});
