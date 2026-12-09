import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getLegacyNavGroups,
  getLegacyNavItems,
  getNavItemByPathname,
  isLegacyNavItemActive,
} from "@/components/layout/navigation";
import {
  buildSyntheticFullV5FixtureJson,
  buildSyntheticLegacyV1FixtureJson,
  checkSubjectDeletionSafety,
  createEmptyAcademicEnvelope,
  createInMemoryReadOnlyLegacySourceReader,
  evaluateIdbPreviewGuard,
  evaluateStudyCoreReleaseOrigin,
  evaluateReleaseCandidateConfig,
  getBuildReleaseCandidateConfig,
  getClientRuntimeIdbPreviewGuardSnapshot,
  getLegacyHomeHref,
  getServerRuntimeIdbPreviewGuardSnapshot,
  IDB_PREVIEW_RECORD_VERSION,
  IdbPreviewController,
  InMemoryTransactionalIdbDriver,
  isRootDetachedForCandidate,
} from "@/features/scheduler-preview/idb-preview";
import {
  computeCalendarKeyMove,
  formatCalendarDayAriaLabelPtBR,
  selectLocalDashboardModel,
  selectMonthlyCalendarModel,
  shiftLocalDateByMonthsClamped,
} from "@/features/scheduler-preview/idb-preview/local-overview-selectors";
import {
  createFictionalLegacyEnvelope,
  createFictionalScheduleEnvelope,
  FICTIONAL_SUBJECT_IDS,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "@/features/scheduler-preview/persistence";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";

const FIXED_NOW = "2026-12-09T15:30:00.000Z";

describe("StudyCore 5.0 Slice 03 hard origin & build guard", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fails closed in default builds, remote hosts, bad protocols, and mismatched ports", () => {
    expect(
      evaluateIdbPreviewGuard({
        envEnabled: false,
        protocol: "http:",
        hostname: "127.0.0.1",
        port: "3050",
      }).allowed,
    ).toBe(false);

    for (const host of [
      "studycore.vercel.app",
      "example.com",
      "192.168.1.5",
      "0.0.0.0",
      "localhost.evil.com",
    ]) {
      const res = evaluateIdbPreviewGuard({
        envEnabled: true,
        protocol: "https:",
        hostname: host,
        port: "",
      });
      expect(res.allowed, host).toBe(false);
      if (!res.allowed) {
        expect(res.reason, host).toBe("non-loopback-origin");
      }
    }

    const badProtocol = evaluateIdbPreviewGuard({
      envEnabled: true,
      protocol: "file:",
      hostname: "localhost",
      port: "",
    });
    expect(badProtocol.allowed).toBe(false);
    if (!badProtocol.allowed) {
      expect(badProtocol.reason).toBe("invalid-protocol");
    }

    const wrongPort = evaluateIdbPreviewGuard({
      envEnabled: true,
      expectedPort: "3050",
      protocol: "http:",
      hostname: "127.0.0.1",
      port: "3000",
    });
    expect(wrongPort.allowed).toBe(false);
    if (!wrongPort.allowed) {
      expect(wrongPort.reason).toBe("port-mismatch");
    }

    const allowed = evaluateIdbPreviewGuard({
      envEnabled: true,
      expectedPort: "3050",
      protocol: "http:",
      hostname: "127.0.0.1",
      port: "3050",
      origin: "http://127.0.0.1:3050",
    });
    expect(allowed).toEqual({
      allowed: true,
      originLabel: "http://127.0.0.1:3050",
    });
  });

  it("provides deterministic, referentially stable hydration-safe SSR snapshots without false block status", () => {
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");
    const disabledSnap1 = getServerRuntimeIdbPreviewGuardSnapshot();
    const disabledSnap2 = getServerRuntimeIdbPreviewGuardSnapshot();
    expect(disabledSnap1).toBe(disabledSnap2);
    expect(disabledSnap1.status).toBe("resolved");
    expect(disabledSnap1.allowed).toBe(false);
    if (disabledSnap1.status !== "resolved" || disabledSnap1.allowed) {
      throw new Error(
        `Expected resolved blocked snapshot, received status="${disabledSnap1.status}" (allowed=${String(disabledSnap1.allowed)})`,
      );
    }
    expect(disabledSnap1.reason).toBe("build-flag-disabled");

    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
    vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "3050");
    const checkingSnap1 = getServerRuntimeIdbPreviewGuardSnapshot();
    const checkingSnap2 = getServerRuntimeIdbPreviewGuardSnapshot();
    expect(checkingSnap1).toBe(checkingSnap2);
    expect(checkingSnap1.status).toBe("checking");
    expect(checkingSnap1.allowed).toBe(false);
    if (checkingSnap1.status !== "checking") {
      throw new Error(
        `Expected checking snapshot, received status="${checkingSnap1.status}"`,
      );
    }
    expect(checkingSnap1.title).toContain("Verificando origem local");

    // In Node (typeof window === "undefined"), client snapshot falls back to server checking snapshot safely
    expect(getClientRuntimeIdbPreviewGuardSnapshot()).toBe(checkingSnap1);
  });
});

describe("StudyCore 5.0 Slice 03 IndexedDB transactional controller", () => {
  it("opens empty with zero seeding, persists move and undo across reload, and blocks stale undo after another tab edits", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // First open: uninitialized, zero writes
    const initial = await tabA.readCommittedSnapshot();
    expect(initial.ok).toBe(true);
    if (initial.ok) {
      expect(initial.record).toBeNull();
    }
    expect(driver.getStats().commits).toBe(0);

    // Explicit opt-in load fictional week
    const loaded = await tabA.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(loaded.record.revision).toBe(1);
    expect(loaded.record.dataOrigin).toBe("fictional-fixture");

    // Move Study Block 13:30–15:00 -> 16:00–17:30
    const moved = await tabA.commitStudyBlockMove(
      loaded.record.revision,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: "2026-12-09T15:31:00.000Z" },
    );
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.record.revision).toBe(2);
    expect(moved.record.lastMove?.committedAtRevision).toBe(2);

    // Simulate full page reload with fresh controller instance over same DB
    const reloadedTab = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const afterReload = await reloadedTab.readCommittedSnapshot();
    expect(afterReload.ok).toBe(true);
    if (!afterReload.ok || !afterReload.record) return;
    const movedBlock = afterReload.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.startMinutes : null).toBe(
      16 * 60,
    );

    // Undo after reload succeeds at matching revision 2 -> 3
    const undone = await reloadedTab.commitUndoLastMove(2, {
      nowIso: "2026-12-09T15:32:00.000Z",
    });
    expect(undone.ok).toBe(true);
    if (!undone.ok) return;
    expect(undone.record.revision).toBe(3);
    const restoredBlock = undone.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(
      restoredBlock && !restoredBlock.allDay ? restoredBlock.startMinutes : null,
    ).toBe(13 * 60 + 30);

    // Move again (rev 3 -> 4), then Tab B imports legacy v1 (rev 4 -> 5), then stale Undo from Tab A MUST fail
    const movedAgain = await reloadedTab.commitStudyBlockMove(
      3,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: "2026-12-09T15:33:00.000Z" },
    );
    expect(movedAgain.ok).toBe(true);
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const legacyFix = buildSyntheticLegacyV1FixtureJson();
    const legPlan = await tabB.planBackupImport(legacyFix.json, {
      nowIso: "2026-12-09T15:34:00.000Z",
    });
    expect(legPlan.ok).toBe(true);
    if (!legPlan.ok) return;
    const legCommit = await tabB.confirmBackupImport(legPlan.plan, {
      nowIso: "2026-12-09T15:34:00.000Z",
    });
    expect(legCommit.ok).toBe(true);

    const snapBeforeStaleUndo = driver.getCommittedSnapshot();
    const staleUndo = await reloadedTab.commitUndoLastMove(4, {
      nowIso: "2026-12-09T15:35:00.000Z",
    });
    expect(staleUndo.ok).toBe(false);
    if (!staleUndo.ok) {
      expect(staleUndo.reason).toBe("stale-revision");
      expect(staleUndo.actualRevision).toBe(5);
    }
    expect(driver.getCommittedSnapshot()).toEqual(snapBeforeStaleUndo);
  });

  it("rejects stale writers across 60 forced same-origin races (20 restore/restore, 20 save/restore, 20 restore/save) and preserves both streams on 10 explicit aborts", async () => {
    const fullFixA = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-08",
      "2026-12-08T12:00:00.000Z",
    );
    const fullFixB = buildSyntheticFullV5FixtureJson(
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      "2026-12-09",
      "2026-12-09T12:00:00.000Z",
    );
    expect(fullFixA.ok && fullFixB.ok).toBe(true);
    if (!fullFixA.ok || !fullFixB.ok) return;

    // 20x restore vs restore
    for (let i = 0; i < 20; i += 1) {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await tabA.loadFictionalFixture(0, { nowIso: FIXED_NOW });

      const planA = await tabA.planBackupImport(fullFixA.json, {
        nowIso: FIXED_NOW,
      });
      const planB = await tabB.planBackupImport(fullFixB.json, {
        nowIso: FIXED_NOW,
      });
      expect(planA.ok && planB.ok).toBe(true);
      if (!planA.ok || !planB.ok) return;

      const [resA, resB] =
        i % 2 === 0
          ? await Promise.all([
              tabA.confirmBackupImport(planA.plan, { nowIso: FIXED_NOW }),
              tabB.confirmBackupImport(planB.plan, { nowIso: FIXED_NOW }),
            ])
          : await Promise.all([
              tabB.confirmBackupImport(planB.plan, { nowIso: FIXED_NOW }),
              tabA.confirmBackupImport(planA.plan, { nowIso: FIXED_NOW }),
            ]);

      expect(Number(resA.ok) + Number(resB.ok)).toBe(1);
      const loser = resA.ok ? resB : resA;
      expect(loser.ok).toBe(false);
      if (!loser.ok) {
        expect(loser.reason).toBe("stale-revision");
      }
      const after = await tabA.readCommittedSnapshot();
      expect(after.ok && after.record?.revision === 2).toBe(true);
    }

    // 20x save vs restore + 20x restore vs save
    for (let i = 0; i < 40; i += 1) {
      const driver = new InMemoryTransactionalIdbDriver();
      const tabA = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      const tabB = new IdbPreviewController(
        driver,
        DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
      );
      await tabA.loadFictionalFixture(0, { nowIso: FIXED_NOW });

      const restorePlan = await tabB.planBackupImport(fullFixB.json, {
        nowIso: FIXED_NOW,
      });
      expect(restorePlan.ok).toBe(true);
      if (!restorePlan.ok) return;

      const saveCall = () =>
        tabA.commitStudyBlockMove(
          1,
          WEDNESDAY_STUDY_BLOCK_ITEM_ID,
          16 * 60,
          17 * 60 + 30,
          { nowIso: FIXED_NOW },
        );
      const restoreCall = () =>
        tabB.confirmBackupImport(restorePlan.plan, { nowIso: FIXED_NOW });

      const [r1, r2] =
        i < 20
          ? await Promise.all([saveCall(), restoreCall()])
          : await Promise.all([restoreCall(), saveCall()]);

      expect(Number(r1.ok) + Number(r2.ok)).toBe(1);
      const loser = r1.ok ? r2 : r1;
      if (!loser.ok) {
        expect(loser.reason).toBe("stale-revision");
      }
    }

    // 10x explicit aborts / quota faults preserve both streams and revision
    const abortDriver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      abortDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    const snapBeforeAborts = abortDriver.getCommittedSnapshot();

    for (let i = 0; i < 10; i += 1) {
      abortDriver.failNextWrite(i % 2 === 0 ? "aborted" : "quota-exceeded");
      const plan = await ctrl.planBackupImport(fullFixB.json, {
        nowIso: FIXED_NOW,
      });
      expect(plan.ok).toBe(true);
      if (!plan.ok) return;
      const aborted = await ctrl.confirmBackupImport(plan.plan, {
        nowIso: FIXED_NOW,
      });
      expect(aborted.ok).toBe(false);
      expect(abortDriver.getCommittedSnapshot()).toEqual(snapBeforeAborts);
    }
  });

  it("imports legacy v1 preserving schedule, rejects dangling refs without mutation, round-trips v5 after reload, and fails closed on IndexedDB errors", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    await ctrl.commitStudyBlockMove(
      1,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );
    const snapBeforeLegacy = driver.getCommittedSnapshot();

    // Dangling reference in legacy v1 -> rejected with ZERO bytes changed
    const baseLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const missingDbLegacy = {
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
    const danglingPlan = await ctrl.planBackupImport(
      JSON.stringify(missingDbLegacy),
      { nowIso: FIXED_NOW },
    );
    expect(danglingPlan.ok).toBe(true);
    if (danglingPlan.ok) {
      expect(danglingPlan.plan.status).toBe("rejected-dangling-references");
      expect(danglingPlan.plan.referenceIssues).toHaveLength(1);
      const blocked = await ctrl.confirmBackupImport(danglingPlan.plan);
      expect(blocked.ok).toBe(false);
    }
    expect(driver.getCommittedSnapshot()).toEqual(snapBeforeLegacy);

    // Valid legacy v1 import preserves moved schedule untouched
    const validLegacyFix = buildSyntheticLegacyV1FixtureJson();
    const legPlan = await ctrl.planBackupImport(validLegacyFix.json, {
      nowIso: FIXED_NOW,
    });
    expect(legPlan.ok && legPlan.plan.status === "ready").toBe(true);
    if (!legPlan.ok) return;
    const legRes = await ctrl.confirmBackupImport(legPlan.plan, {
      nowIso: FIXED_NOW,
    });
    expect(legRes.ok).toBe(true);
    if (!legRes.ok) return;
    const movedBlock = legRes.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.startMinutes : null).toBe(
      16 * 60,
    );
    expect(
      legRes.record.academic.subjects.some((s) =>
        s.name.includes("Redes de Computadores"),
      ),
    ).toBe(true);

    // Export full v5 -> import into fresh isolated DB -> reload -> re-export identical JSON
    const exp1 = await ctrl.exportConsistentBackup({
      exportedAt: FIXED_NOW,
      dateStamp: "2026-12-09",
    });
    expect(exp1.ok).toBe(true);
    if (!exp1.ok) return;

    const freshDriver = new InMemoryTransactionalIdbDriver();
    const freshCtrl = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const fullPlan = await freshCtrl.planBackupImport(exp1.json, {
      nowIso: FIXED_NOW,
    });
    expect(fullPlan.ok && fullPlan.plan.status === "ready").toBe(true);
    if (!fullPlan.ok) return;
    const fullRes = await freshCtrl.confirmBackupImport(fullPlan.plan, {
      nowIso: FIXED_NOW,
    });
    expect(fullRes.ok).toBe(true);

    const reloadedFresh = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const exp2 = await reloadedFresh.exportConsistentBackup({
      exportedAt: FIXED_NOW,
      dateStamp: "2026-12-09",
    });
    expect(exp2.ok).toBe(true);
    if (exp2.ok) {
      expect(exp2.json).toBe(exp1.json);
    }

    // Malformed JSON rejected
    const badJson = await ctrl.planBackupImport("{broken");
    expect(badJson.ok).toBe(false);

    // Fail closed on unavailable, unsupported-version, and invalid stored state
    const errDriver = new InMemoryTransactionalIdbDriver();
    const errCtrl = new IdbPreviewController(
      errDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    errDriver.setPersistentFault("unavailable");
    const unavail = await errCtrl.readCommittedSnapshot();
    expect(unavail.ok).toBe(false);
    if (!unavail.ok) expect(unavail.reason).toBe("unavailable");

    errDriver.setPersistentFault("unsupported-version");
    const badVer = await errCtrl.readCommittedSnapshot();
    expect(badVer.ok).toBe(false);
    if (!badVer.ok) expect(badVer.reason).toBe("unsupported-version");

    errDriver.setPersistentFault(null);
    errDriver.seedRawRecord({ recordVersion: 1, revision: 1, broken: true });
    const invalidStored = await errCtrl.readCommittedSnapshot();
    expect(invalidStored.ok).toBe(false);
    if (!invalidStored.ok) expect(invalidStored.reason).toBe("invalid-stored-state");
  });

  it("enforces persistent Subject & Assignment lifecycle, archive protection, dependency-safe deletion & reassignment, rename propagation, and reload persistence", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // 1. Create two subjects starting from uninitialized DB (rev 0 -> 1 -> 2)
    const subA = await ctrl.commitCreateSubject(
      0,
      { name: "Física Experimental", color: "#4F46E5", teacher: "Prof. Silva", term: "2026.2" },
      { id: "subj-fisica", nowIso: FIXED_NOW },
    );
    expect(subA.ok).toBe(true);
    if (!subA.ok) throw new Error("Expected Subject A create to succeed");
    expect(subA.record.revision).toBe(1);
    expect(subA.record.schedule.items).toHaveLength(0);

    const subB = await ctrl.commitCreateSubject(
      1,
      { name: "Lógica Aplicada", color: "#10B981", term: "2026.2" },
      { id: "subj-logica", nowIso: FIXED_NOW },
    );
    expect(subB.ok).toBe(true);
    if (!subB.ok) throw new Error("Expected Subject B create to succeed");
    expect(subB.record.revision).toBe(2);

    // 2. Create assignment on Subject A -> blocks deleting Subject A
    const asgn1 = await ctrl.commitCreateAssignment(
      2,
      {
        subjectId: "subj-fisica",
        title: "Relatório de Óptica",
        dueDate: "2026-12-01",
        priority: "high",
        description: "Incluir tabela de incertezas.",
      },
      { id: "asgn-optica", nowIso: FIXED_NOW },
    );
    expect(asgn1.ok).toBe(true);
    if (!asgn1.ok) throw new Error("Expected Assignment create to succeed");
    expect(asgn1.record.revision).toBe(3);

    const snapBeforeBlockedDelete = driver.getCommittedSnapshot();
    const safetyBlocked = checkSubjectDeletionSafety(
      "subj-fisica",
      asgn1.record.academic,
      asgn1.record.schedule,
    );
    expect(safetyBlocked.allowed).toBe(false);
    expect(safetyBlocked.counts.assignments).toBe(1);
    expect(safetyBlocked.counts.total).toBe(1);

    const blockedDelete = await ctrl.commitDeleteSubject(3, "subj-fisica", {
      nowIso: FIXED_NOW,
    });
    expect(blockedDelete.ok).toBe(false);
    if (!blockedDelete.ok) {
      expect(blockedDelete.reason).toBe("rejected-dangling-references");
    }
    expect(driver.getCommittedSnapshot()).toEqual(snapBeforeBlockedDelete);

    // 3. Archive Subject A: preserves existing assignment, blocks NEW links, allows editing historical assignment while keeping Subject A
    const archivedA = await ctrl.commitToggleSubjectArchive(3, "subj-fisica", {
      nowIso: FIXED_NOW,
    });
    expect(archivedA.ok).toBe(true);
    if (!archivedA.ok) throw new Error("Expected archive to succeed");
    expect(archivedA.record.revision).toBe(4);
    expect(archivedA.record.academic.assignments).toHaveLength(1);

    const newOnArchived = await ctrl.commitCreateAssignment(
      4,
      {
        subjectId: "subj-fisica",
        title: "Nova tarefa em arquivada",
        dueDate: "2026-12-10",
        priority: "low",
      },
      { id: "asgn-blocked", nowIso: FIXED_NOW },
    );
    expect(newOnArchived.ok).toBe(false);
    if (!newOnArchived.ok) {
      expect(newOnArchived.reason).toBe("invalid-operation");
    }

    // Create an assignment on active Subject B (rev 5) and verify reassigning it to archived Subject A is rejected
    const asgnB = await ctrl.commitCreateAssignment(
      4,
      {
        subjectId: "subj-logica",
        title: "Tabela Verdade",
        dueDate: "2026-12-12",
        priority: "medium",
      },
      { id: "asgn-logica-1", nowIso: FIXED_NOW },
    );
    expect(asgnB.ok).toBe(true);
    if (!asgnB.ok) throw new Error("Expected Subject B assignment create to succeed");
    expect(asgnB.record.revision).toBe(5);

    const reassignToArchived = await ctrl.commitUpdateAssignment(
      5,
      "asgn-logica-1",
      { subjectId: "subj-fisica" },
      { nowIso: FIXED_NOW },
    );
    expect(reassignToArchived.ok).toBe(false);
    if (!reassignToArchived.ok) {
      expect(reassignToArchived.reason).toBe("invalid-operation");
    }

    // Editing historical assignment while keeping archived Subject A is allowed (rev 6)
    const editHistorical = await ctrl.commitUpdateAssignment(
      5,
      "asgn-optica",
      { title: "Relatório de Óptica (Revisado)", subjectId: "subj-fisica" },
      { nowIso: FIXED_NOW },
    );
    expect(editHistorical.ok).toBe(true);
    if (!editHistorical.ok) throw new Error("Expected historical edit to succeed");
    expect(editHistorical.record.revision).toBe(6);

    // 4. Reassign historical assignment from Subject A to active Subject B (rev 7) -> Subject A now safe to delete (rev 8)
    const reassigned = await ctrl.commitUpdateAssignment(
      6,
      "asgn-optica",
      { subjectId: "subj-logica" },
      { nowIso: FIXED_NOW },
    );
    expect(reassigned.ok).toBe(true);
    if (!reassigned.ok) throw new Error("Expected reassignment to succeed");
    expect(reassigned.record.revision).toBe(7);

    const safetyNowAllowed = checkSubjectDeletionSafety(
      "subj-fisica",
      reassigned.record.academic,
      reassigned.record.schedule,
    );
    expect(safetyNowAllowed.allowed).toBe(true);
    expect(safetyNowAllowed.counts.total).toBe(0);

    const deletedA = await ctrl.commitDeleteSubject(7, "subj-fisica", {
      nowIso: FIXED_NOW,
    });
    expect(deletedA.ok).toBe(true);
    if (!deletedA.ok) throw new Error("Expected safe Subject A delete to succeed");
    expect(deletedA.record.revision).toBe(8);
    expect(deletedA.record.academic.subjects.map((s) => s.id)).toEqual([
      "subj-logica",
    ]);

    // 5. Complete & reopen assignment (rev 9 -> 10) + reload check via fresh controller
    const completed = await ctrl.commitToggleAssignmentStatus(
      8,
      "asgn-optica",
      { nowIso: FIXED_NOW },
    );
    expect(completed.ok).toBe(true);
    if (!completed.ok) throw new Error("Expected complete toggle to succeed");
    expect(
      completed.record.academic.assignments.find((a) => a.id === "asgn-optica")
        ?.status,
    ).toBe("completed");

    const reopened = await ctrl.commitToggleAssignmentStatus(9, "asgn-optica", {
      nowIso: FIXED_NOW,
    });
    expect(reopened.ok).toBe(true);
    if (!reopened.ok) throw new Error("Expected reopen toggle to succeed");
    expect(
      reopened.record.academic.assignments.find((a) => a.id === "asgn-optica")
        ?.status,
    ).toBe("pending");

    const reloadedCtrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const reloadedSnap = await reloadedCtrl.readCommittedSnapshot();
    expect(reloadedSnap.ok).toBe(true);
    if (!reloadedSnap.ok || !reloadedSnap.record) {
      throw new Error("Expected reloaded snapshot");
    }
    expect(reloadedSnap.record.revision).toBe(10);
    expect(reloadedSnap.record.academic.subjects).toHaveLength(1);
    expect(reloadedSnap.record.academic.assignments).toHaveLength(2);

    // 6. Schedule links (including all-day items) block deletion AND rename propagates to linked schedule items
    const fixtureDriver = new InMemoryTransactionalIdbDriver();
    const fixtureCtrl = new IdbPreviewController(
      fixtureDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await fixtureCtrl.loadFictionalFixture(0, {
      nowIso: FIXED_NOW,
    });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    const dsSafety = checkSubjectDeletionSafety(
      FICTIONAL_SUBJECT_IDS.dataStructures,
      seeded.record.academic,
      seeded.record.schedule,
    );
    expect(dsSafety.allowed).toBe(false);
    expect(dsSafety.counts.scheduleItems).toBeGreaterThanOrEqual(3); // class + study + all-day Lista 05

    const renamedCalc = await fixtureCtrl.commitUpdateSubject(
      1,
      FICTIONAL_SUBJECT_IDS.calculus,
      { name: "Cálculo Vetorial" },
      { nowIso: FIXED_NOW },
    );
    expect(renamedCalc.ok).toBe(true);
    if (!renamedCalc.ok) throw new Error("Expected rename commit");
    const calcScheduleItems = renamedCalc.record.schedule.items.filter(
      (item) => item.subjectId === FICTIONAL_SUBJECT_IDS.calculus,
    );
    expect(calcScheduleItems.length).toBeGreaterThan(0);
    expect(
      calcScheduleItems.every((item) => item.subjectLabel === "Cálculo Vetorial"),
    ).toBe(true);
  });

  it("rejects stale two-tab academic writes and invalid payloads without changing revision or bytes", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const tabA = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const tabB = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    const seeded = await tabA.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    // Tab A advances rev 1 -> 2
    const tabAEdit = await tabA.commitUpdateSubject(
      1,
      FICTIONAL_SUBJECT_IDS.calculus,
      { name: "Cálculo II — Aba A" },
      { nowIso: FIXED_NOW },
    );
    expect(tabAEdit.ok).toBe(true);
    const snapRev2 = driver.getCommittedSnapshot();

    // Tab B attempts stale edits at expectedRevision=1 -> all rejected, rev 2 untouched
    const staleUpdate = await tabB.commitUpdateSubject(
      1,
      FICTIONAL_SUBJECT_IDS.calculus,
      { name: "Cálculo II — Aba B" },
      { nowIso: FIXED_NOW },
    );
    expect(staleUpdate.ok).toBe(false);
    if (!staleUpdate.ok) {
      expect(staleUpdate.reason).toBe("stale-revision");
      expect(staleUpdate.actualRevision).toBe(2);
    }

    const staleToggle = await tabB.commitToggleAssignmentStatus(
      1,
      "00000000-0000-4000-8000-000000000201",
      { nowIso: FIXED_NOW },
    );
    expect(staleToggle.ok).toBe(false);
    if (!staleToggle.ok) {
      expect(staleToggle.reason).toBe("stale-revision");
    }
    expect(driver.getCommittedSnapshot()).toEqual(snapRev2);

    // Invalid payloads rejected at current rev 2 without incrementing revision or mutating bytes
    const invalidSubj = await tabA.commitCreateSubject(
      2,
      { name: "   ", color: "not-a-color" },
      { nowIso: FIXED_NOW },
    );
    expect(invalidSubj.ok).toBe(false);
    if (!invalidSubj.ok) {
      expect(invalidSubj.reason).toBe("invalid-operation");
    }

    const invalidAsgn = await tabA.commitCreateAssignment(
      2,
      {
        subjectId: FICTIONAL_SUBJECT_IDS.calculus,
        title: "Entrega com data inválida",
        dueDate: "2026-02-31",
        priority: "high",
      },
      { nowIso: FIXED_NOW },
    );
    expect(invalidAsgn.ok).toBe(false);
    if (!invalidAsgn.ok) {
      expect(invalidAsgn.reason).toBe("invalid-operation");
    }
    expect(driver.getCommittedSnapshot()).toEqual(snapRev2);

    // Concurrent two-tab race at rev 2 yields strictly 1 winner and 1 stale-revision loser
    const [r1, r2] = await Promise.all([
      tabA.commitToggleAssignmentStatus(
        2,
        "00000000-0000-4000-8000-000000000201",
        { nowIso: FIXED_NOW },
      ),
      tabB.commitToggleSubjectArchive(2, FICTIONAL_SUBJECT_IDS.softwareEngineering, {
        nowIso: FIXED_NOW,
      }),
    ]);
    expect(Number(r1.ok) + Number(r2.ok)).toBe(1);
    const loser = r1.ok ? r2 : r1;
    if (!loser.ok) {
      expect(loser.reason).toBe("stale-revision");
      expect(loser.actualRevision).toBe(3);
    }
  });

  it("round-trips full 5.0 backup with edited Subjects, Assignments, and Schedule and preserves schedule on legacy v1 import", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    await ctrl.commitStudyBlockMove(
      1,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );
    await ctrl.commitCreateSubject(
      2,
      { name: "Compiladores", color: "#8B5CF6", term: "2026.2" },
      { id: "subj-compiladores", nowIso: FIXED_NOW },
    );
    await ctrl.commitCreateAssignment(
      3,
      {
        subjectId: "subj-compiladores",
        title: "Analisador Léxico",
        dueDate: "2026-12-16",
        priority: "high",
      },
      { id: "asgn-lexico", nowIso: FIXED_NOW },
    );
    await ctrl.commitToggleAssignmentStatus(
      4,
      "00000000-0000-4000-8000-000000000201",
      { nowIso: FIXED_NOW },
    );

    const exported = await ctrl.exportConsistentBackup({
      exportedAt: FIXED_NOW,
      dateStamp: "2026-12-09",
    });
    expect(exported.ok).toBe(true);
    if (!exported.ok) throw new Error("Expected full 5.0 export to succeed");

    // Restore into fresh DB and verify every edit survived
    const freshDriver = new InMemoryTransactionalIdbDriver();
    const freshCtrl = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const plan5 = await freshCtrl.planBackupImport(exported.json, {
      nowIso: FIXED_NOW,
    });
    expect(plan5.ok && plan5.plan.status === "ready").toBe(true);
    if (!plan5.ok) throw new Error("Expected ready 5.0 plan");
    const restored = await freshCtrl.confirmBackupImport(plan5.plan, {
      nowIso: FIXED_NOW,
    });
    expect(restored.ok).toBe(true);
    if (!restored.ok) throw new Error("Expected 5.0 restore commit");

    expect(
      restored.record.academic.subjects.some((s) => s.id === "subj-compiladores"),
    ).toBe(true);
    expect(
      restored.record.academic.assignments.some((a) => a.id === "asgn-lexico"),
    ).toBe(true);
    expect(
      restored.record.academic.assignments.find(
        (a) => a.id === "00000000-0000-4000-8000-000000000201",
      )?.status,
    ).toBe("completed");
    const moved = restored.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(moved && !moved.allDay ? moved.startMinutes : null).toBe(16 * 60);

    // Legacy v1 import replaces academic records while preserving the edited 16:00–17:30 schedule
    const legacyV1 = buildSyntheticLegacyV1FixtureJson();
    const planV1 = await freshCtrl.planBackupImport(legacyV1.json, {
      nowIso: FIXED_NOW,
    });
    expect(planV1.ok && planV1.plan.status === "ready").toBe(true);
    if (!planV1.ok) throw new Error("Expected ready legacy v1 plan");
    const importedV1 = await freshCtrl.confirmBackupImport(planV1.plan, {
      nowIso: FIXED_NOW,
    });
    expect(importedV1.ok).toBe(true);
    if (!importedV1.ok) throw new Error("Expected legacy v1 commit");
    expect(importedV1.record.academic.subjects).toHaveLength(6);
    const preservedMove = importedV1.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(preservedMove && !preservedMove.allDay ? preservedMove.startMinutes : null).toBe(
      16 * 60,
    );
  });

  it("toggles subject archive and assignment status with strict status values and rejects repeated stale retries without altering newer data", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    const seeded = await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected initial fixture commit");

    const subjectId = "00000000-0000-4000-8000-000000000101";
    const assignmentId = "00000000-0000-4000-8000-000000000201";

    // Archive -> Reactivate round-trip (rev #2 -> #3)
    const archived = await ctrl.commitToggleSubjectArchive(1, subjectId, {
      nowIso: FIXED_NOW,
    });
    expect(archived.ok).toBe(true);
    if (!archived.ok) throw new Error("Expected archive toggle to commit");
    expect(archived.record.revision).toBe(2);
    expect(
      archived.record.academic.subjects.find((s) => s.id === subjectId)?.status,
    ).toBe("archived");

    const reactivated = await ctrl.commitToggleSubjectArchive(2, subjectId, {
      nowIso: FIXED_NOW,
    });
    expect(reactivated.ok).toBe(true);
    if (!reactivated.ok) throw new Error("Expected reactivate toggle to commit");
    expect(reactivated.record.revision).toBe(3);
    expect(
      reactivated.record.academic.subjects.find((s) => s.id === subjectId)
        ?.status,
    ).toBe("active");

    // External writer commits rev #4 on both subject and assignment
    const tabBSubject = await ctrl.commitUpdateSubject(
      3,
      subjectId,
      { name: "Cálculo II — Revisão B4" },
      { nowIso: FIXED_NOW },
    );
    expect(tabBSubject.ok).toBe(true);
    if (!tabBSubject.ok) throw new Error("Expected Tab B subject update");

    const tabBAsgn = await ctrl.commitUpdateAssignment(
      4,
      assignmentId,
      { title: "Lista 3 — Revisão B5" },
      { nowIso: FIXED_NOW },
    );
    expect(tabBAsgn.ok).toBe(true);
    if (!tabBAsgn.ok) throw new Error("Expected Tab B assignment update");

    const commitsAfterTabB = driver.getStats().commits;

    // Repeated stale attempts pinned to rev #3 must all fail with 0 new commits and unchanged rev #5 data
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const staleSubj = await ctrl.commitUpdateSubject(
        3,
        subjectId,
        { name: `Tentativa obsoleta ${attempt}` },
        { nowIso: FIXED_NOW },
      );
      expect(staleSubj.ok).toBe(false);
      if (staleSubj.ok) throw new Error("Expected stale subject update abort");
      expect(staleSubj.reason).toBe("stale-revision");
      expect(staleSubj.actualRevision).toBe(5);

      const staleArchive = await ctrl.commitToggleSubjectArchive(3, subjectId, {
        nowIso: FIXED_NOW,
      });
      expect(staleArchive.ok).toBe(false);
      if (staleArchive.ok) throw new Error("Expected stale archive abort");
      expect(staleArchive.reason).toBe("stale-revision");
      expect(staleArchive.actualRevision).toBe(5);

      const staleAsgn = await ctrl.commitUpdateAssignment(
        3,
        assignmentId,
        { title: `Atividade obsoleta ${attempt}` },
        { nowIso: FIXED_NOW },
      );
      expect(staleAsgn.ok).toBe(false);
      if (staleAsgn.ok) throw new Error("Expected stale assignment update abort");
      expect(staleAsgn.reason).toBe("stale-revision");
      expect(staleAsgn.actualRevision).toBe(5);

      const staleDeleteAsgn = await ctrl.commitDeleteAssignment(
        3,
        assignmentId,
        { nowIso: FIXED_NOW },
      );
      expect(staleDeleteAsgn.ok).toBe(false);
      if (staleDeleteAsgn.ok) {
        throw new Error("Expected stale assignment delete abort");
      }
      expect(staleDeleteAsgn.reason).toBe("stale-revision");
      expect(staleDeleteAsgn.actualRevision).toBe(5);
    }

    expect(driver.getStats().commits).toBe(commitsAfterTabB);
    const live = await ctrl.readCommittedSnapshot();
    expect(live.ok).toBe(true);
    if (!live.ok || !live.record) throw new Error("Expected live snapshot");
    expect(live.record.revision).toBe(5);
    expect(
      live.record.academic.subjects.find((s) => s.id === subjectId)?.name,
    ).toBe("Cálculo II — Revisão B4");
    expect(
      live.record.academic.subjects.find((s) => s.id === subjectId)?.status,
    ).toBe("active");
    expect(
      live.record.academic.assignments.find((a) => a.id === assignmentId)?.title,
    ).toBe("Lista 3 — Revisão B5");
  });

  it("commits atomic Assessment CRUD preserving 0 vs null grades, archived-subject rules, unrelated records/undo, and rejects invalid/stale/concurrent writes", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    const seeded = await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    const activeSubjectId = "00000000-0000-4000-8000-000000000101";
    const otherActiveId = "00000000-0000-4000-8000-000000000102";
    const archivedSubjectId = "00000000-0000-4000-8000-000000000105";
    const historicalArchivedAsmtId = "00000000-0000-4000-8000-000000000306";

    const subjectsJsonBefore = JSON.stringify(seeded.record.academic.subjects);
    const assignmentsJsonBefore = JSON.stringify(
      seeded.record.academic.assignments,
    );
    const sessionsJsonBefore = JSON.stringify(
      seeded.record.academic.studySessions,
    );
    const scheduleJsonBefore = JSON.stringify(seeded.record.schedule);

    // 1. Create assessment with grade: 0 (explicit numeric zero, NOT null) -> rev #2
    const createdZero = await ctrl.commitCreateAssessment(
      1,
      {
        subjectId: activeSubjectId,
        title: "Prova Zero Controlada",
        date: "2026-12-12",
        grade: 0,
        weight: 1.5,
      },
      { id: "asmt-zero-11b", nowIso: FIXED_NOW },
    );
    expect(createdZero.ok).toBe(true);
    if (!createdZero.ok) throw new Error("Expected zero-grade assessment commit");
    expect(createdZero.record.revision).toBe(2);
    const zeroRow = createdZero.record.academic.assessments.find(
      (a) => a.id === "asmt-zero-11b",
    );
    expect(zeroRow?.grade).toBe(0);
    expect(zeroRow?.weight).toBe(1.5);

    // 2. Create assessment with grade: null (absent grade) -> rev #3
    const createdNull = await ctrl.commitCreateAssessment(
      2,
      {
        subjectId: activeSubjectId,
        title: "Trabalho Sem Nota",
        date: "2026-12-14",
        grade: null,
        weight: 2.5,
      },
      { id: "asmt-null-11b", nowIso: FIXED_NOW },
    );
    expect(createdNull.ok).toBe(true);
    if (!createdNull.ok) throw new Error("Expected null-grade assessment commit");
    expect(createdNull.record.revision).toBe(3);
    const nullRow = createdNull.record.academic.assessments.find(
      (a) => a.id === "asmt-null-11b",
    );
    expect(nullRow?.grade).toBeNull();
    expect(nullRow?.weight).toBe(2.5);

    // Unrelated academic collections and schedule remain byte-for-byte identical
    expect(JSON.stringify(createdNull.record.academic.subjects)).toBe(
      subjectsJsonBefore,
    );
    expect(JSON.stringify(createdNull.record.academic.assignments)).toBe(
      assignmentsJsonBefore,
    );
    expect(JSON.stringify(createdNull.record.academic.studySessions)).toBe(
      sessionsJsonBefore,
    );
    expect(JSON.stringify(createdNull.record.schedule)).toBe(scheduleJsonBefore);

    // 3. Invalid inputs & archived-subject creation/reassignment abort with 0 commits
    const commitsBeforeInvalids = driver.getStats().commits;
    const archivedCreate = await ctrl.commitCreateAssessment(
      3,
      {
        subjectId: archivedSubjectId,
        title: "Bloqueada em Arquivada",
        date: "2026-12-12",
        grade: 8,
        weight: 1,
      },
      { id: "asmt-blocked-arch", nowIso: FIXED_NOW },
    );
    expect(archivedCreate.ok).toBe(false);

    const invalidGradeHigh = await ctrl.commitCreateAssessment(
      3,
      {
        subjectId: activeSubjectId,
        title: "Nota > 10",
        date: "2026-12-12",
        grade: 10.5,
        weight: 1,
      },
      { id: "asmt-bad-grade", nowIso: FIXED_NOW },
    );
    expect(invalidGradeHigh.ok).toBe(false);

    const invalidWeight = await ctrl.commitCreateAssessment(
      3,
      {
        subjectId: activeSubjectId,
        title: "Peso Zero",
        date: "2026-12-12",
        grade: 5,
        weight: 0,
      },
      { id: "asmt-bad-weight", nowIso: FIXED_NOW },
    );
    expect(invalidWeight.ok).toBe(false);

    const reassignToArchived = await ctrl.commitUpdateAssessment(
      3,
      "asmt-zero-11b",
      { subjectId: archivedSubjectId },
      { nowIso: FIXED_NOW },
    );
    expect(reassignToArchived.ok).toBe(false);
    expect(driver.getStats().commits).toBe(commitsBeforeInvalids);

    // 4. Historical archived assessment edit preserving current archived subject succeeds (rev #4)
    const editHistorical = await ctrl.commitUpdateAssessment(
      3,
      historicalArchivedAsmtId,
      { title: "Prova Final (Histórico Revisado)", grade: 9.25 },
      { nowIso: FIXED_NOW },
    );
    expect(editHistorical.ok).toBe(true);
    if (!editHistorical.ok) throw new Error("Expected historical edit commit");
    expect(editHistorical.record.revision).toBe(4);
    expect(
      editHistorical.record.academic.assessments.find(
        (a) => a.id === historicalArchivedAsmtId,
      )?.subjectId,
    ).toBe(archivedSubjectId);

    // 5. Update 0 -> null and null -> 0 explicitly (rev #5 -> #6)
    const zeroToNull = await ctrl.commitUpdateAssessment(
      4,
      "asmt-zero-11b",
      { grade: null, subjectId: otherActiveId },
      { nowIso: FIXED_NOW },
    );
    expect(zeroToNull.ok).toBe(true);
    if (!zeroToNull.ok) throw new Error("Expected 0 -> null update");
    expect(
      zeroToNull.record.academic.assessments.find(
        (a) => a.id === "asmt-zero-11b",
      )?.grade,
    ).toBeNull();

    const nullToZero = await ctrl.commitUpdateAssessment(
      5,
      "asmt-null-11b",
      { grade: 0 },
      { nowIso: FIXED_NOW },
    );
    expect(nullToZero.ok).toBe(true);
    if (!nullToZero.ok) throw new Error("Expected null -> 0 update");
    expect(
      nullToZero.record.academic.assessments.find(
        (a) => a.id === "asmt-null-11b",
      )?.grade,
    ).toBe(0);

    // 6. Concurrent two-tab race at rev #6 yields strictly 1 winner & 1 stale-revision
    const [raceA, raceB] = await Promise.all([
      ctrl.commitUpdateAssessment(
        6,
        "asmt-null-11b",
        { title: "Corrida A" },
        { nowIso: FIXED_NOW },
      ),
      ctrl.commitUpdateAssessment(
        6,
        "asmt-null-11b",
        { title: "Corrida B" },
        { nowIso: FIXED_NOW },
      ),
    ]);
    const winners = [raceA, raceB].filter((r) => r.ok);
    const staleLosers = [raceA, raceB].filter(
      (r) => !r.ok && r.reason === "stale-revision",
    );
    expect(winners).toHaveLength(1);
    expect(staleLosers).toHaveLength(1);

    // 7. Repeated stale delete pinned at rev #6 fails with 0 new commits
    const commitsAtRev7 = driver.getStats().commits;
    for (let i = 0; i < 2; i += 1) {
      const staleDel = await ctrl.commitDeleteAssessment(6, "asmt-null-11b", {
        nowIso: FIXED_NOW,
      });
      expect(staleDel.ok).toBe(false);
      if (staleDel.ok) throw new Error("Expected stale delete abort");
      expect(staleDel.reason).toBe("stale-revision");
      expect(staleDel.actualRevision).toBe(7);
    }
    expect(driver.getStats().commits).toBe(commitsAtRev7);

    // 8. Safe delete at rev #7 -> rev #8, then move + undo preserves academic byte-for-byte
    const deleted = await ctrl.commitDeleteAssessment(7, "asmt-zero-11b", {
      nowIso: FIXED_NOW,
    });
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) throw new Error("Expected assessment delete commit");
    expect(deleted.record.revision).toBe(8);
    expect(
      deleted.record.academic.assessments.some((a) => a.id === "asmt-zero-11b"),
    ).toBe(false);

    const academicBeforeMove = JSON.stringify(deleted.record.academic);
    const moved = await ctrl.commitStudyBlockMove(
      8,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );
    expect(moved.ok).toBe(true);
    const undone = await ctrl.commitUndoLastMove(9, { nowIso: FIXED_NOW });
    expect(undone.ok).toBe(true);
    if (!undone.ok) throw new Error("Expected schedule-only undo commit");
    expect(JSON.stringify(undone.record.academic)).toBe(academicBeforeMove);
  });

  it("preserves exact 0 vs null assessment grades and weights across full 5.0 backup round-trip and legacy v1 import", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    await ctrl.commitCreateAssessment(
      1,
      {
        subjectId: "00000000-0000-4000-8000-000000000101",
        title: "Exame Nota Zero",
        date: "2026-12-13",
        grade: 0,
        weight: 1.5,
      },
      { id: "asmt-bkp-zero", nowIso: FIXED_NOW },
    );
    await ctrl.commitCreateAssessment(
      2,
      {
        subjectId: "00000000-0000-4000-8000-000000000101",
        title: "Exame Nota Ausente",
        date: "2026-12-15",
        grade: null,
        weight: 2.5,
      },
      { id: "asmt-bkp-null", nowIso: FIXED_NOW },
    );
    await ctrl.commitStudyBlockMove(
      3,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );

    const exported = await ctrl.exportConsistentBackup({
      exportedAt: FIXED_NOW,
      dateStamp: "2026-12-09",
    });
    expect(exported.ok).toBe(true);
    if (!exported.ok) throw new Error("Expected 5.0 export");

    const freshDriver = new InMemoryTransactionalIdbDriver();
    const freshCtrl = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const plan5 = await freshCtrl.planBackupImport(exported.json, {
      nowIso: FIXED_NOW,
    });
    expect(plan5.ok && plan5.plan.status === "ready").toBe(true);
    if (!plan5.ok) throw new Error("Expected ready 5.0 plan");
    const restored = await freshCtrl.confirmBackupImport(plan5.plan, {
      nowIso: FIXED_NOW,
    });
    expect(restored.ok).toBe(true);
    if (!restored.ok) throw new Error("Expected 5.0 restore commit");

    const restoredZero = restored.record.academic.assessments.find(
      (a) => a.id === "asmt-bkp-zero",
    );
    const restoredNull = restored.record.academic.assessments.find(
      (a) => a.id === "asmt-bkp-null",
    );
    expect(restoredZero?.grade).toBe(0);
    expect(restoredZero?.weight).toBe(1.5);
    expect(restoredNull?.grade).toBeNull();
    expect(restoredNull?.weight).toBe(2.5);

    // Legacy v1 import restores legacy assessments (0 vs null) while keeping moved 16:00–17:30 schedule
    const legacyV1 = buildSyntheticLegacyV1FixtureJson();
    const planV1 = await freshCtrl.planBackupImport(legacyV1.json, {
      nowIso: FIXED_NOW,
    });
    expect(planV1.ok && planV1.plan.status === "ready").toBe(true);
    if (!planV1.ok) throw new Error("Expected ready v1 plan");
    const importedV1 = await freshCtrl.confirmBackupImport(planV1.plan, {
      nowIso: FIXED_NOW,
    });
    expect(importedV1.ok).toBe(true);
    if (!importedV1.ok) throw new Error("Expected v1 import commit");
    expect(
      importedV1.record.academic.assessments.find(
        (a) => a.id === "00000000-0000-4000-8000-000000000304",
      )?.grade,
    ).toBe(0);
    expect(
      importedV1.record.academic.assessments.find(
        (a) => a.id === "00000000-0000-4000-8000-000000000302",
      )?.grade,
    ).toBeNull();
    const movedBlock = importedV1.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.startMinutes : null).toBe(
      16 * 60,
    );
  });

  it("commits atomic StudySession CRUD (1–1440 integer minutes, archived rules, stale/concurrent protection) strictly separated from schedule and undo", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    const activeSubjectId = "00000000-0000-4000-8000-000000000101";
    const otherActiveId = "00000000-0000-4000-8000-000000000102";
    const archivedSubjectId = "00000000-0000-4000-8000-000000000105";
    const historicalSessionId = "00000000-0000-4000-8000-000000000404";

    const subjectsBefore = JSON.stringify(seeded.record.academic.subjects);
    const assignmentsBefore = JSON.stringify(seeded.record.academic.assignments);
    const assessmentsBefore = JSON.stringify(seeded.record.academic.assessments);
    const scheduleBefore = JSON.stringify(seeded.record.schedule);

    // 1. Create valid min/max boundary sessions (1 min & 1440 min) touching ONLY studySessions (rev #2 -> #3)
    const createdMin = await ctrl.commitCreateStudySession(
      1,
      {
        subjectId: activeSubjectId,
        date: "2026-12-11",
        durationMinutes: 1,
        notes: "  Revisão relâmpago  ",
      },
      { id: "sess-11c-min", nowIso: FIXED_NOW },
    );
    expect(createdMin.ok).toBe(true);
    if (!createdMin.ok) throw new Error("Expected min session commit");
    expect(createdMin.record.revision).toBe(2);
    expect(
      createdMin.record.academic.studySessions.find(
        (s) => s.id === "sess-11c-min",
      ),
    ).toEqual({
      id: "sess-11c-min",
      subjectId: activeSubjectId,
      date: "2026-12-11",
      durationMinutes: 1,
      notes: "Revisão relâmpago",
    });
    expect(JSON.stringify(createdMin.record.academic.subjects)).toBe(
      subjectsBefore,
    );
    expect(JSON.stringify(createdMin.record.academic.assignments)).toBe(
      assignmentsBefore,
    );
    expect(JSON.stringify(createdMin.record.academic.assessments)).toBe(
      assessmentsBefore,
    );
    expect(JSON.stringify(createdMin.record.schedule)).toBe(scheduleBefore);

    const createdMax = await ctrl.commitCreateStudySession(
      2,
      {
        subjectId: otherActiveId,
        date: "2026-12-12",
        durationMinutes: 1440,
        notes: "   ",
      },
      { id: "sess-11c-max", nowIso: FIXED_NOW },
    );
    expect(createdMax.ok).toBe(true);
    if (!createdMax.ok) throw new Error("Expected max session commit");
    const maxRec = createdMax.record.academic.studySessions.find(
      (s) => s.id === "sess-11c-max",
    );
    expect(maxRec?.durationMinutes).toBe(1440);
    expect(maxRec?.notes).toBeUndefined();

    // 2. Reject invalid durations (0, -5, 1441, 45.5), invalid date, >500 notes, and archived create/reassign with 0 commits
    const commitsBeforeInvalids = driver.getStats().commits;
    const invalidCalls = [
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-12-12",
          durationMinutes: 0,
        },
        { id: "sess-bad-0", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-12-12",
          durationMinutes: -10,
        },
        { id: "sess-bad-neg", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-12-12",
          durationMinutes: 1441,
        },
        { id: "sess-bad-1441", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-12-12",
          durationMinutes: 45.5,
        },
        { id: "sess-bad-float", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-02-30",
          durationMinutes: 45,
        },
        { id: "sess-bad-date", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: activeSubjectId,
          date: "2026-12-12",
          durationMinutes: 45,
          notes: "x".repeat(501),
        },
        { id: "sess-bad-notes", nowIso: FIXED_NOW },
      ),
      ctrl.commitCreateStudySession(
        3,
        {
          subjectId: archivedSubjectId,
          date: "2026-12-12",
          durationMinutes: 30,
        },
        { id: "sess-bad-arch", nowIso: FIXED_NOW },
      ),
      ctrl.commitUpdateStudySession(
        3,
        "sess-11c-min",
        { subjectId: archivedSubjectId },
        { nowIso: FIXED_NOW },
      ),
    ];
    for (const promise of invalidCalls) {
      const res = await promise;
      expect(res.ok).toBe(false);
    }
    expect(driver.getStats().commits).toBe(commitsBeforeInvalids);

    // 3. Historical edit on archived-subject session preserves archived link (rev #4)
    const editHistorical = await ctrl.commitUpdateStudySession(
      3,
      historicalSessionId,
      { durationMinutes: 85, notes: "Revisão histórica atualizada" },
      { nowIso: FIXED_NOW },
    );
    expect(editHistorical.ok).toBe(true);
    if (!editHistorical.ok) throw new Error("Expected historical edit commit");
    expect(editHistorical.record.revision).toBe(4);
    expect(
      editHistorical.record.academic.studySessions.find(
        (s) => s.id === historicalSessionId,
      ),
    ).toMatchObject({
      subjectId: archivedSubjectId,
      durationMinutes: 85,
      notes: "Revisão histórica atualizada",
    });

    // 4. Edit duration 1 -> 55 min & clear notes (rev #5)
    const edited = await ctrl.commitUpdateStudySession(
      4,
      "sess-11c-min",
      { durationMinutes: 55, notes: "" },
      { nowIso: FIXED_NOW },
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) throw new Error("Expected study session edit commit");
    const editedRec = edited.record.academic.studySessions.find(
      (s) => s.id === "sess-11c-min",
    );
    expect(editedRec?.durationMinutes).toBe(55);
    expect(editedRec?.notes).toBeUndefined();

    // 5. Concurrent two-tab race at rev #5 -> strictly 1 winner & 1 stale-revision loser (rev #6)
    const [raceA, raceB] = await Promise.all([
      ctrl.commitUpdateStudySession(
        5,
        "sess-11c-min",
        { durationMinutes: 60 },
        { nowIso: FIXED_NOW },
      ),
      ctrl.commitUpdateStudySession(
        5,
        "sess-11c-min",
        { durationMinutes: 70 },
        { nowIso: FIXED_NOW },
      ),
    ]);
    expect([raceA, raceB].filter((r) => r.ok)).toHaveLength(1);
    expect(
      [raceA, raceB].filter((r) => !r.ok && r.reason === "stale-revision"),
    ).toHaveLength(1);

    // 6. Repeated stale delete pinned at rev #5 aborts with 0 new commits
    const commitsAtRev6 = driver.getStats().commits;
    for (let i = 0; i < 2; i += 1) {
      const staleDel = await ctrl.commitDeleteStudySession(5, "sess-11c-min", {
        nowIso: FIXED_NOW,
      });
      expect(staleDel.ok).toBe(false);
      if (staleDel.ok) throw new Error("Expected stale delete abort");
      expect(staleDel.reason).toBe("stale-revision");
      expect(staleDel.actualRevision).toBe(6);
    }
    expect(driver.getStats().commits).toBe(commitsAtRev6);

    // 7. Safe delete at rev #6 -> #7, then planned block move (#8) + undo (#9) preserves studySessions byte-for-byte
    const deleted = await ctrl.commitDeleteStudySession(6, "sess-11c-max", {
      nowIso: FIXED_NOW,
    });
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) throw new Error("Expected delete commit");
    expect(deleted.record.revision).toBe(7);
    expect(
      deleted.record.academic.studySessions.some(
        (s) => s.id === "sess-11c-max",
      ),
    ).toBe(false);
    expect(JSON.stringify(deleted.record.schedule)).toBe(scheduleBefore);

    const academicBeforeMove = JSON.stringify(deleted.record.academic);
    const moved = await ctrl.commitStudyBlockMove(
      7,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );
    expect(moved.ok).toBe(true);
    const undone = await ctrl.commitUndoLastMove(8, { nowIso: FIXED_NOW });
    expect(undone.ok).toBe(true);
    if (!undone.ok) throw new Error("Expected schedule-only undo commit");
    expect(JSON.stringify(undone.record.academic)).toBe(academicBeforeMove);
  });

  it("preserves exact StudySession records and Performance inputs across full 5.0 backup round-trip and legacy v1 import", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    await ctrl.commitCreateStudySession(
      1,
      {
        subjectId: "00000000-0000-4000-8000-000000000101",
        date: "2026-12-11",
        durationMinutes: 50,
        notes: "Sessão 5.0 persistida",
      },
      { id: "sess-bkp-11c", nowIso: FIXED_NOW },
    );
    await ctrl.commitStudyBlockMove(
      2,
      WEDNESDAY_STUDY_BLOCK_ITEM_ID,
      16 * 60,
      17 * 60 + 30,
      { nowIso: FIXED_NOW },
    );

    const exported = await ctrl.exportConsistentBackup({
      exportedAt: FIXED_NOW,
      dateStamp: "2026-12-09",
    });
    expect(exported.ok).toBe(true);
    if (!exported.ok) throw new Error("Expected 5.0 export");

    const freshDriver = new InMemoryTransactionalIdbDriver();
    const freshCtrl = new IdbPreviewController(
      freshDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const plan5 = await freshCtrl.planBackupImport(exported.json, {
      nowIso: FIXED_NOW,
    });
    expect(plan5.ok && plan5.plan.status === "ready").toBe(true);
    if (!plan5.ok) throw new Error("Expected ready 5.0 plan");
    const restored = await freshCtrl.confirmBackupImport(plan5.plan, {
      nowIso: FIXED_NOW,
    });
    expect(restored.ok).toBe(true);
    if (!restored.ok) throw new Error("Expected 5.0 restore commit");
    expect(
      restored.record.academic.studySessions.find(
        (s) => s.id === "sess-bkp-11c",
      ),
    ).toEqual({
      id: "sess-bkp-11c",
      subjectId: "00000000-0000-4000-8000-000000000101",
      date: "2026-12-11",
      durationMinutes: 50,
      notes: "Sessão 5.0 persistida",
    });

    // Legacy v1 import restores legacy studySessions while keeping moved 16:00–17:30 schedule
    const legacyV1 = buildSyntheticLegacyV1FixtureJson();
    const planV1 = await freshCtrl.planBackupImport(legacyV1.json, {
      nowIso: FIXED_NOW,
    });
    expect(planV1.ok && planV1.plan.status === "ready").toBe(true);
    if (!planV1.ok) throw new Error("Expected ready v1 plan");
    const importedV1 = await freshCtrl.confirmBackupImport(planV1.plan, {
      nowIso: FIXED_NOW,
    });
    expect(importedV1.ok).toBe(true);
    if (!importedV1.ok) throw new Error("Expected v1 import commit");
    expect(
      importedV1.record.academic.studySessions.find(
        (s) => s.id === "00000000-0000-4000-8000-000000000401",
      )?.durationMinutes,
    ).toBe(90);
    expect(
      importedV1.record.academic.studySessions.find(
        (s) => s.id === "00000000-0000-4000-8000-000000000404",
      )?.durationMinutes,
    ).toBe(75);
    const movedBlock = importedV1.record.schedule.items.find(
      (i) => i.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID,
    );
    expect(movedBlock && !movedBlock.allDay ? movedBlock.startMinutes : null).toBe(
      16 * 60,
    );
  });

  it("derives R01 Dashboard metrics purely from committed snapshots (0,00 vs null, active/archived, Seg–Dom study excluding planned blocks) with zero DB writes", async () => {
    // 1. Empty snapshot
    const emptyModel = selectLocalDashboardModel(null, "2026-12-09");
    expect(emptyModel.hasAnyRecords).toBe(false);
    expect(emptyModel.metrics.activeSubjectsCount).toBe(0);
    expect(emptyModel.metrics.overallAverage).toBeNull();
    expect(emptyModel.metrics.weeklyStudyMinutes).toBe(0);
    expect(emptyModel.upcomingRows).toHaveLength(0);

    // 2. Fixture snapshot: 4 active, 1 archived, 4 pending active (1 overdue), overall avg 6.00 (archived 8.75 excluded), 270 min Seg–Dom (schedule blocks excluded)
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    const commitsAfterSeed = driver.getStats().commits;
    const model1 = selectLocalDashboardModel(seeded.record, "2026-12-09");
    expect(model1.hasAnyRecords).toBe(true);
    expect(model1.metrics.activeSubjectsCount).toBe(4);
    expect(model1.metrics.archivedSubjectsCount).toBe(1);
    expect(model1.metrics.pendingAssignmentsCount).toBe(3);
    expect(model1.metrics.overdueAssignmentsCount).toBe(1);
    expect(model1.metrics.overallAverage).toBeCloseTo(6, 5);
    expect(model1.hasZeroOverallAverage).toBe(false);
    expect(model1.gradedActiveSubjectsCount).toBe(2);
    expect(model1.ungradedActiveSubjectsCount).toBe(2);
    expect(model1.archivedGradedSubjectsCount).toBe(1);
    expect(model1.metrics.weeklyStudyMinutes).toBe(270);
    expect(model1.weeklySessionsCount).toBe(3);
    expect(model1.upcomingRows).toHaveLength(3);
    expect(model1.upcomingRows[0]?.isOverdue).toBe(true);

    // 3. Distinguishes real 0,00 overall average from absent (null) on a minimal local workspace
    const d2 = new InMemoryTransactionalIdbDriver();
    const c2 = new IdbPreviewController(d2, DEFAULT_LEGACY_ENVELOPE_VALIDATOR);
    const s1 = await c2.commitCreateSubject(
      0,
      { name: "Física I", color: "#2563EB" },
      { id: "subj-zero-11d", nowIso: FIXED_NOW },
    );
    expect(s1.ok).toBe(true);
    if (!s1.ok) throw new Error("Expected subject create");
    const ungradedModel = selectLocalDashboardModel(s1.record, "2026-12-09");
    expect(ungradedModel.metrics.overallAverage).toBeNull();
    expect(ungradedModel.hasZeroOverallAverage).toBe(false);

    const aZero = await c2.commitCreateAssessment(
      1,
      {
        subjectId: "subj-zero-11d",
        title: "Prova Zero",
        date: "2026-12-08",
        grade: 0,
        weight: 2,
      },
      { id: "asmt-zero-11d", nowIso: FIXED_NOW },
    );
    expect(aZero.ok).toBe(true);
    if (!aZero.ok) throw new Error("Expected zero assessment create");
    const zeroModel = selectLocalDashboardModel(aZero.record, "2026-12-09");
    expect(zeroModel.metrics.overallAverage).toBe(0);
    expect(zeroModel.hasZeroOverallAverage).toBe(true);

    // Zero writes occurred from selector invocations on driver
    expect(driver.getStats().commits).toBe(commitsAfterSeed);
  });

  it("derives R05 Monthly Calendar grid and APG keyboard navigation (year rollover, leap year Feb 29, multi-event days, clamping) with zero DB writes", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const seeded = await ctrl.loadFictionalFixture(0, { nowIso: FIXED_NOW });
    expect(seeded.ok).toBe(true);
    if (!seeded.ok) throw new Error("Expected fixture seed");

    // Add both an assignment and an assessment on 2026-12-15 (which already has Avaliação Contínua)
    const addAsgn = await ctrl.commitCreateAssignment(
      1,
      {
        subjectId: "00000000-0000-4000-8000-000000000101",
        title: "Entrega Extra no Mesmo Dia",
        dueDate: "2026-12-15",
        priority: "high",
        description: "Descrição detalhada para o dia 15/12/2026.",
      },
      { id: "asgn-11d-same-day", nowIso: FIXED_NOW },
    );
    expect(addAsgn.ok).toBe(true);
    if (!addAsgn.ok) throw new Error("Expected assignment create");

    const commitsBefore = driver.getStats().commits;
    const decModel = selectMonthlyCalendarModel(
      addAsgn.record,
      2026,
      12,
      "2026-12-09",
      "2026-12-15",
    );
    expect(decModel.monthLabel).toBe("Dezembro de 2026");
    expect(decModel.cells.length % 7).toBe(0);
    expect(decModel.weeks.every((w) => w.length === 7)).toBe(true);
    expect(decModel.selectedCell?.date).toBe("2026-12-15");
    expect(decModel.selectedCell?.assignments).toHaveLength(1);
    expect(decModel.selectedCell?.assessments).toHaveLength(1);

    // Slice 11D r2 accessible name contract: starts with exact visible day (and "Hoje" for today), preserving full civil date, adjacent-month note, and event counts/types
    const dec01Cell = decModel.cells.find((c) => c.date === "2026-12-01")!;
    const dec09Cell = decModel.cells.find((c) => c.date === "2026-12-09")!;
    const nov30Cell = decModel.cells.find((c) => c.date === "2026-11-30")!;
    const jan01Cell = decModel.cells.find((c) => c.date === "2027-01-01")!;
    expect(formatCalendarDayAriaLabelPtBR(dec01Cell)).toBe(
      "1 — 01/12/2026, sem entregas ou avaliações",
    );
    expect(formatCalendarDayAriaLabelPtBR(dec09Cell)).toBe(
      "9 Hoje — 09/12/2026, sem entregas ou avaliações",
    );
    expect(formatCalendarDayAriaLabelPtBR(decModel.selectedCell!)).toBe(
      "15 — 15/12/2026, 1 entrega, 1 avaliação",
    );
    expect(formatCalendarDayAriaLabelPtBR(nov30Cell)).toBe(
      "30 — 30/11/2026, fora do mês exibido, sem entregas ou avaliações",
    );
    expect(formatCalendarDayAriaLabelPtBR(jan01Cell)).toBe(
      "1 — 01/01/2027, fora do mês exibido, sem entregas ou avaliações",
    );

    // Leap year February 2024 (29 days) vs non-leap February 2025 (28 days)
    const feb2024 = selectMonthlyCalendarModel(
      addAsgn.record,
      2024,
      2,
      "2024-02-28",
      "2024-02-29",
    );
    expect(feb2024.monthLabel).toBe("Fevereiro de 2024");
    expect(
      feb2024.cells.some((c) => c.date === "2024-02-29" && c.isCurrentMonth),
    ).toBe(true);
    const feb2025 = selectMonthlyCalendarModel(
      addAsgn.record,
      2025,
      2,
      "2025-02-28",
      "2025-02-28",
    );
    expect(feb2025.cells.some((c) => c.date === "2025-02-29")).toBe(false);

    // APG keyboard navigation: year rollover, leap day, Home/End, PageUp/PageDown clamping
    expect(computeCalendarKeyMove("2026-12-31", "ArrowRight", false)).toBe(
      "2027-01-01",
    );
    expect(computeCalendarKeyMove("2027-01-01", "ArrowLeft", false)).toBe(
      "2026-12-31",
    );
    expect(computeCalendarKeyMove("2024-03-01", "ArrowLeft", false)).toBe(
      "2024-02-29",
    );
    expect(computeCalendarKeyMove("2024-01-31", "PageDown", false)).toBe(
      "2024-02-29",
    );
    expect(computeCalendarKeyMove("2024-02-29", "PageDown", true)).toBe(
      "2025-02-28",
    );
    expect(computeCalendarKeyMove("2026-12-09", "Home", false)).toBe(
      "2026-12-07",
    );
    expect(computeCalendarKeyMove("2026-12-09", "End", false)).toBe(
      "2026-12-13",
    );
    expect(shiftLocalDateByMonthsClamped("2026-12-31", 1)).toBe("2027-01-31");
    expect(shiftLocalDateByMonthsClamped("2026-01-31", 1)).toBe("2026-02-28");
    expect(computeCalendarKeyMove("2026-12-09", "Tab", false)).toBeNull();
    expect(driver.getStats().commits).toBe(commitsBefore);
  });

  it("performs guided one-time read-only copy preserving IDs, references, existing 5.0 schedule, exact legacy bytes, reload, and full 5.0 backup/recovery", async () => {
    const legacyEnvelope = createFictionalLegacyEnvelope("2026-12-09");
    const liveLegacyRaw: string | null = JSON.stringify(legacyEnvelope);
    const initialRawSnapshot = liveLegacyRaw;
    const legacyReader = createInMemoryReadOnlyLegacySourceReader(() => ({
      ok: true,
      raw: liveLegacyRaw,
    }));

    // Seed a 5.0 workspace that ALREADY has a schedule (with linked subjectIds matching legacy)
    // and 0 academic records -> guided copy must preserve the existing 5.0 schedule intact!
    const driver = new InMemoryTransactionalIdbDriver();
    const existingSchedule = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      moveWednesdayStudyBlock: true,
      linkSubjectIds: true,
    });
    driver.seedRawRecord({
      recordVersion: IDB_PREVIEW_RECORD_VERSION,
      revision: 1,
      updatedAt: FIXED_NOW,
      dataOrigin: "empty",
      academic: createEmptyAcademicEnvelope(),
      schedule: existingSchedule,
      lastMove: null,
    });

    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // Before transfer: checkGuidedTransferDivergence does NOT read localStorage
    let readCallsBefore = 0;
    const countingReader = createInMemoryReadOnlyLegacySourceReader(() => {
      readCallsBefore += 1;
      return { ok: true, raw: liveLegacyRaw };
    });
    const preDiv = await ctrl.checkGuidedTransferDivergence(countingReader);
    expect(preDiv.status).toBe("not-transferred");
    expect(readCallsBefore).toBe(0);

    // Inspect read-only -> zero commits, exact counts & preserved schedule count
    const inspected = await ctrl.inspectGuidedLegacyTransfer(legacyReader, {
      nowIso: FIXED_NOW,
    });
    expect(inspected.status).toBe("ready");
    if (inspected.status !== "ready") throw new Error("Expected ready plan");
    expect(driver.getStats().commits).toBe(0);
    expect(inspected.plan.expectedRevision).toBe(1);
    expect(inspected.plan.sourceSummary).toEqual({
      subjectsCount: 5,
      assignmentsCount: 5,
      assessmentsCount: 6,
      studySessionsCount: 4,
    });
    expect(inspected.plan.archivedSubjectsCount).toBe(1);
    expect(inspected.plan.preservedScheduleItemsCount).toBe(
      existingSchedule.items.length,
    );
    expect(inspected.plan.approvedRawJson).toBe(initialRawSnapshot);

    // Confirm atomic one-time copy -> rev 1 -> 2, IDs/refs/schedule preserved, legacy untouched
    const confirmed = await ctrl.confirmGuidedLegacyTransfer(
      inspected.plan,
      legacyReader,
      { nowIso: "2026-12-09T15:35:00.000Z" },
    );
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) throw new Error("Expected guided transfer commit");
    expect(confirmed.record.revision).toBe(2);
    expect(confirmed.record.dataOrigin).toBe("imported-legacy");
    expect(confirmed.record.academic).toEqual(legacyEnvelope);
    expect(confirmed.record.schedule.items).toEqual(existingSchedule.items);
    expect(confirmed.commitBoundaryDrift).toBe(false);
    expect(confirmed.divergence.status).toBe("in-sync");
    expect(confirmed.receipt.copiedAtRevision).toBe(2);
    expect(confirmed.receipt.sourceRawJson).toBe(initialRawSnapshot);
    expect(liveLegacyRaw).toBe(initialRawSnapshot);

    // Subsequent inspection returns already-transferred (never recopies)
    const reInspect = await ctrl.inspectGuidedLegacyTransfer(legacyReader);
    expect(reInspect.status).toBe("already-transferred");

    // Post-copy 5.0 edit (rev 2 -> 3) preserves receipt & full 5.0 backup/restore roundtrip
    const createdSubject = await ctrl.commitCreateSubject(
      2,
      { name: "Compiladores (Pós-cópia 5.0)", color: "#7C3AED", term: "2026.2" },
      { id: "subj-post-copy-50", nowIso: "2026-12-09T15:40:00.000Z" },
    );
    expect(createdSubject.ok).toBe(true);
    if (!createdSubject.ok) throw new Error("Expected post-copy 5.0 edit");
    expect(createdSubject.record.revision).toBe(3);

    // Reload (new controller on same driver) confirms receipt + post-copy edit + in-sync legacy
    const reloadedCtrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const loaded = await reloadedCtrl.readCommittedWorkspaceWithReceipt();
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) throw new Error("Expected reload success");
    expect(loaded.record?.revision).toBe(3);
    expect(
      loaded.record?.academic.subjects.some((s) => s.id === "subj-post-copy-50"),
    ).toBe(true);
    expect(loaded.receipt?.copiedAtRevision).toBe(2);

    // Full 5.0 backup export -> confirmed clear -> restore preserves copied + post-copy edits + schedule
    const exported = await reloadedCtrl.exportConsistentBackup({
      exportedAt: "2026-12-09T15:45:00.000Z",
      dateStamp: "2026-12-09",
    });
    expect(exported.ok).toBe(true);
    if (!exported.ok) throw new Error("Expected full 5.0 backup export");

    const cleared = await reloadedCtrl.clearWorkspace(3, {
      nowIso: "2026-12-09T15:46:00.000Z",
    });
    expect(cleared.ok).toBe(true);
    const afterClear = await reloadedCtrl.readCommittedWorkspaceWithReceipt();
    expect(afterClear.ok).toBe(true);
    if (afterClear.ok) {
      expect(afterClear.receipt).toBeNull();
    }

    const plannedRestore = await reloadedCtrl.planBackupImport(exported.json);
    expect(plannedRestore.ok).toBe(true);
    if (!plannedRestore.ok) throw new Error("Expected restore plan");
    const restored = await reloadedCtrl.confirmBackupImport(
      plannedRestore.plan,
    );
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(
        restored.record.academic.subjects.some(
          (s) => s.id === "subj-post-copy-50",
        ),
      ).toBe(true);
      expect(restored.record.schedule.items).toEqual(existingSchedule.items);
    }
    expect(liveLegacyRaw).toBe(initialRawSnapshot);
  });

  it("fails closed on missing/empty/invalid/dangling/occupied states and keeps snapshot + receipt atomic on interrupted transactions", async () => {
    const driver = new InMemoryTransactionalIdbDriver();
    const ctrl = new IdbPreviewController(
      driver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );

    // 1. Missing source
    const noSource = await ctrl.inspectGuidedLegacyTransfer(
      createInMemoryReadOnlyLegacySourceReader(() => ({ ok: true, raw: null })),
    );
    expect(noSource.status).toBe("no-source");

    // 2. Empty valid envelope
    const emptySource = await ctrl.inspectGuidedLegacyTransfer(
      createInMemoryReadOnlyLegacySourceReader(() => ({
        ok: true,
        raw: JSON.stringify(createEmptyAcademicEnvelope()),
      })),
    );
    expect(emptySource.status).toBe("empty-source");

    // 3. Corrupted JSON & unsupported schemaVersion fail closed
    const badJson = await ctrl.inspectGuidedLegacyTransfer(
      createInMemoryReadOnlyLegacySourceReader(() => ({
        ok: true,
        raw: "{invalid-json",
      })),
    );
    expect(badJson.status).toBe("invalid-source");

    const badVersion = await ctrl.inspectGuidedLegacyTransfer(
      createInMemoryReadOnlyLegacySourceReader(() => ({
        ok: true,
        raw: JSON.stringify({
          ...createFictionalLegacyEnvelope("2026-12-09"),
          schemaVersion: 99,
        }),
      })),
    );
    expect(badVersion.status).toBe("invalid-source");

    // 4. Dangling schedule reference when 5.0 schedule links to a subject absent from legacy
    const danglingDriver = new InMemoryTransactionalIdbDriver();
    const sched = createFictionalScheduleEnvelope({
      updatedAt: FIXED_NOW,
      linkSubjectIds: true,
    });
    danglingDriver.seedRawRecord({
      recordVersion: IDB_PREVIEW_RECORD_VERSION,
      revision: 1,
      updatedAt: FIXED_NOW,
      dataOrigin: "empty",
      academic: createEmptyAcademicEnvelope(),
      schedule: sched,
      lastMove: null,
    });
    const danglingCtrl = new IdbPreviewController(
      danglingDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const minimalLegacy = {
      ...createEmptyAcademicEnvelope(),
      subjects: [
        {
          id: "00000000-0000-4000-8000-000000000999",
          name: "Disciplina Não Vinculada",
          color: "#2563EB",
          status: "active" as const,
        },
      ],
    };
    const danglingRes = await danglingCtrl.inspectGuidedLegacyTransfer(
      createInMemoryReadOnlyLegacySourceReader(() => ({
        ok: true,
        raw: JSON.stringify(minimalLegacy),
      })),
    );
    expect(danglingRes.status).toBe("rejected-dangling-references");
    expect(danglingDriver.getStats().commits).toBe(0);

    // 5. Interrupted transaction (aborted & quota-exceeded): neither snapshot nor receipt committed, retry succeeds cleanly
    const validRaw = JSON.stringify(createFictionalLegacyEnvelope("2026-12-09"));
    const reader = createInMemoryReadOnlyLegacySourceReader(() => ({
      ok: true,
      raw: validRaw,
    }));
    const ready = await ctrl.inspectGuidedLegacyTransfer(reader, {
      nowIso: FIXED_NOW,
    });
    expect(ready.status).toBe("ready");
    if (ready.status !== "ready") throw new Error("Expected ready");

    driver.failNextWrite("aborted");
    const aborted = await ctrl.confirmGuidedLegacyTransfer(ready.plan, reader);
    expect(aborted.ok).toBe(false);
    if (!aborted.ok) expect(aborted.reason).toBe("aborted");
    expect(driver.getCommittedSnapshot()).toBeNull();
    expect(driver.getCommittedReceipt()).toBeNull();

    driver.failNextWrite("quota-exceeded");
    const quotaFail = await ctrl.confirmGuidedLegacyTransfer(
      ready.plan,
      reader,
    );
    expect(quotaFail.ok).toBe(false);
    if (!quotaFail.ok) expect(quotaFail.reason).toBe("quota-exceeded");
    expect(driver.getCommittedSnapshot()).toBeNull();
    expect(driver.getCommittedReceipt()).toBeNull();

    // 6. Destination occupied blocks without overwriting or auto-merging
    const occupiedDriver = new InMemoryTransactionalIdbDriver();
    const occupiedCtrl = new IdbPreviewController(
      occupiedDriver,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    await occupiedCtrl.commitCreateSubject(
      0,
      { name: "Disciplina Já Existente 5.0", color: "#059669" },
      { id: "existing-50-subj", nowIso: FIXED_NOW },
    );
    const occupiedRes = await occupiedCtrl.inspectGuidedLegacyTransfer(reader);
    expect(occupiedRes.status).toBe("destination-occupied");
    if (occupiedRes.status === "destination-occupied") {
      expect(occupiedRes.destinationSummary.subjectsCount).toBe(1);
      expect(occupiedRes.sourceSummary?.subjectsCount).toBe(5);
    }
    expect(occupiedDriver.getStats().commits).toBe(1);
  });

  it("rejects pre-commit legacy edits, concurrent 5.0 races, and duplicate confirmations; surfaces commit-boundary drift and post-copy divergence with newer 5.0 edits preserved", async () => {
    const baseLegacy = createFictionalLegacyEnvelope("2026-12-09");
    let liveLegacyRaw: string | null = JSON.stringify(baseLegacy);
    const reader = createInMemoryReadOnlyLegacySourceReader(() => ({
      ok: true,
      raw: liveLegacyRaw,
    }));

    // 1. Legacy tab edits studycore:v1 AFTER review and BEFORE confirm -> aborted with 0 commits
    const d1 = new InMemoryTransactionalIdbDriver();
    const c1 = new IdbPreviewController(d1, DEFAULT_LEGACY_ENVELOPE_VALIDATOR);
    const planRes1 = await c1.inspectGuidedLegacyTransfer(reader, {
      nowIso: FIXED_NOW,
    });
    expect(planRes1.status).toBe("ready");
    if (planRes1.status !== "ready") throw new Error("Expected ready");

    liveLegacyRaw = JSON.stringify({
      ...baseLegacy,
      subjects: [
        ...baseLegacy.subjects,
        {
          id: "00000000-0000-4000-8000-000000000701",
          name: "Edição Legada Antes do Confirmar",
          color: "#0EA5E9",
          status: "active",
        },
      ],
    });
    const staleSourceRes = await c1.confirmGuidedLegacyTransfer(
      planRes1.plan,
      reader,
    );
    expect(staleSourceRes.ok).toBe(false);
    if (!staleSourceRes.ok) {
      expect(staleSourceRes.reason).toBe("source-changed-before-commit");
    }
    expect(d1.getStats().commits).toBe(0);
    expect(d1.getCommittedSnapshot()).toBeNull();

    // 2. Concurrent 5.0 edit before confirm -> aborted with stale-revision (zero overwrite / no auto-merge)
    const planRes2 = await c1.inspectGuidedLegacyTransfer(reader, {
      nowIso: FIXED_NOW,
    });
    expect(planRes2.status).toBe("ready");
    if (planRes2.status !== "ready") throw new Error("Expected ready");
    const concurrent50 = await c1.commitCreateSubject(
      0,
      { name: "Disciplina Concorrente 5.0", color: "#DC2626" },
      { id: "concurrent-50-subj", nowIso: FIXED_NOW },
    );
    expect(concurrent50.ok).toBe(true);
    const staleDestRes = await c1.confirmGuidedLegacyTransfer(
      planRes2.plan,
      reader,
    );
    expect(staleDestRes.ok).toBe(false);
    if (!staleDestRes.ok) {
      expect(staleDestRes.reason).toBe("stale-revision");
      expect(staleDestRes.actualRevision).toBe(1);
    }
    expect(d1.getStats().commits).toBe(1);

    // 3. Duplicate concurrent confirmations -> strictly 1 winner, 1 rejected
    const dRace = new InMemoryTransactionalIdbDriver();
    const cRace = new IdbPreviewController(
      dRace,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const racePlanRes = await cRace.inspectGuidedLegacyTransfer(reader, {
      nowIso: FIXED_NOW,
    });
    expect(racePlanRes.status).toBe("ready");
    if (racePlanRes.status !== "ready") throw new Error("Expected ready");

    const [rA, rB] = await Promise.all([
      cRace.confirmGuidedLegacyTransfer(racePlanRes.plan, reader),
      cRace.confirmGuidedLegacyTransfer(racePlanRes.plan, reader),
    ]);
    const winners = [rA, rB].filter((r) => r.ok);
    const losers = [rA, rB].filter((r) => !r.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    if (losers[0] && !losers[0].ok) {
      expect(losers[0].reason).toBe("already-transferred");
    }
    expect(dRace.getStats().commits).toBe(1);

    // 4. Cross-storage commit-boundary drift: legacy tab writes right as IDB commits
    const dBoundary = new InMemoryTransactionalIdbDriver();
    const cBoundary = new IdbPreviewController(
      dBoundary,
      DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    );
    const boundaryPlan = await cBoundary.inspectGuidedLegacyTransfer(reader, {
      nowIso: FIXED_NOW,
    });
    expect(boundaryPlan.status).toBe("ready");
    if (boundaryPlan.status !== "ready") throw new Error("Expected ready");

    const editedAtBoundary = JSON.stringify({
      ...baseLegacy,
      subjects: [
        ...baseLegacy.subjects,
        {
          id: "00000000-0000-4000-8000-000000000702",
          name: "Edição Legada no Limite do Commit",
          color: "#F59E0B",
          status: "active",
        },
      ],
    });
    dBoundary.setNextCommitBoundaryHook(() => {
      liveLegacyRaw = editedAtBoundary;
    });
    const boundaryCommit = await cBoundary.confirmGuidedLegacyTransfer(
      boundaryPlan.plan,
      reader,
    );
    expect(boundaryCommit.ok).toBe(true);
    if (!boundaryCommit.ok) throw new Error("Expected boundary commit ok");
    expect(boundaryCommit.commitBoundaryDrift).toBe(true);
    expect(boundaryCommit.divergence.status).toBe("diverged-commit-boundary");
    // Neither silently recopied nor overwrote studycore:v1
    expect(liveLegacyRaw).toBe(editedAtBoundary);
    expect(
      boundaryCommit.record.academic.subjects.some(
        (s) => s.id === "00000000-0000-4000-8000-000000000702",
      ),
    ).toBe(false);

    // 5. Newer 5.0 edits + post-copy legacy edits + reload -> recoverable divergence without overwriting 5.0
    const postEdit50 = await cBoundary.commitCreateSubject(
      1,
      { name: "Nova Disciplina 5.0 Pós-Cópia", color: "#10B981" },
      { id: "newer-50-subj", nowIso: "2026-12-09T16:00:00.000Z" },
    );
    expect(postEdit50.ok).toBe(true);

    const divCheck = await cBoundary.checkGuidedTransferDivergence(reader);
    expect(divCheck.status).toBe("checked");
    if (divCheck.status === "checked") {
      expect(divCheck.report.status).toBe("diverged-modified");
      expect(divCheck.report.currentRawJson).toBe(editedAtBoundary);
      expect(divCheck.currentRevision).toBe(2);
    }

    // Corrupted & removed post-copy divergence states
    liveLegacyRaw = "{corrupted";
    const divCorrupt = await cBoundary.checkGuidedTransferDivergence(reader);
    expect(divCorrupt.status).toBe("checked");
    if (divCorrupt.status === "checked") {
      expect(divCorrupt.report.status).toBe("diverged-corrupted");
    }

    liveLegacyRaw = null;
    const divRemoved = await cBoundary.checkGuidedTransferDivergence(reader);
    expect(divRemoved.status).toBe("checked");
    if (divRemoved.status === "checked") {
      expect(divRemoved.report.status).toBe("diverged-removed");
    }

    // 5.0 newer edits remain 100% intact across all divergence checks
    const finalSnap = await cBoundary.readCommittedSnapshot();
    expect(finalSnap.ok).toBe(true);
    if (finalSnap.ok) {
      expect(finalSnap.record?.revision).toBe(2);
      expect(
        finalSnap.record?.academic.subjects.some(
          (s) => s.id === "newer-50-subj",
        ),
      ).toBe(true);
    }
  });

  it("enforces fail-closed isolated 5.0 release candidate config matrix while keeping ordinary builds on / and loopback/port guard unrelaxed", () => {
    // Default / ordinary builds keep "/" on legacy app
    for (const flag of [undefined, "", "0"]) {
      const def = evaluateReleaseCandidateConfig({
        candidateFlag: flag,
        idbPreviewFlag: undefined,
        expectedPort: undefined,
      });
      expect(def.mode).toBe("default-legacy-root");
      expect(getLegacyHomeHref(def)).toBe("/");
      expect(isRootDetachedForCandidate(def)).toBe(false);
    }

    // Malformed candidate flag fails closed
    for (const badFlag of ["true", "yes", "public", "2"]) {
      const res = evaluateReleaseCandidateConfig({
        candidateFlag: badFlag,
        idbPreviewFlag: "1",
        expectedPort: "3050",
      });
      expect(res.mode).toBe("invalid-candidate-config");
      if (res.mode === "invalid-candidate-config") {
        expect(res.reason).toBe("invalid-candidate-flag");
      }
      expect(getLegacyHomeHref(res)).toBe("/legado");
      expect(isRootDetachedForCandidate(res)).toBe(true);
    }

    // Candidate flag without IDB preview flag fails closed
    const missingIdb = evaluateReleaseCandidateConfig({
      candidateFlag: "1",
      idbPreviewFlag: "0",
      expectedPort: "3050",
    });
    expect(missingIdb.mode).toBe("invalid-candidate-config");
    if (missingIdb.mode === "invalid-candidate-config") {
      expect(missingIdb.reason).toBe("missing-idb-preview-flag");
    }

    // Candidate flag without valid dedicated numeric port fails closed (prevents general/public activation)
    for (const badPort of [undefined, "", "0", "abc", "70000", "-1", "3050.5"]) {
      const res = evaluateReleaseCandidateConfig({
        candidateFlag: "1",
        idbPreviewFlag: "1",
        expectedPort: badPort,
      });
      expect(res.mode).toBe("invalid-candidate-config");
      if (res.mode === "invalid-candidate-config") {
        expect(res.reason).toBe("missing-or-invalid-dedicated-port");
      }
    }

    // Valid isolated candidate config enables candidate root on "/" with "/legado" explicit legacy route
    const valid = evaluateReleaseCandidateConfig({
      candidateFlag: "1",
      idbPreviewFlag: "1",
      expectedPort: "3050",
    });
    expect(valid).toEqual({
      mode: "candidate-root-enabled",
      legacyHomeHref: "/legado",
      expectedPort: "3050",
    });
    expect(getLegacyHomeHref(valid)).toBe("/legado");
    expect(isRootDetachedForCandidate(valid)).toBe(true);

    // Existing loopback + dedicated-port guard remains unrelaxed even when candidate config is valid
    expect(
      evaluateIdbPreviewGuard({
        envEnabled: true,
        expectedPort: "3050",
        protocol: "https:",
        hostname: "studycore.vercel.app",
        port: "",
      }).allowed,
    ).toBe(false);
    expect(
      evaluateIdbPreviewGuard({
        envEnabled: true,
        expectedPort: "3050",
        protocol: "http:",
        hostname: "127.0.0.1",
        port: "3000",
      }).allowed,
    ).toBe(false);
    expect(
      evaluateIdbPreviewGuard({
        envEnabled: true,
        expectedPort: "3050",
        protocol: "http:",
        hostname: "127.0.0.1",
        port: "3050",
      }).allowed,
    ).toBe(true);
  });

  it("preserves legacy Hoje navigation when explicitly opted out and points at /legado for normal and isolated candidate builds", () => {
    try {
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "0");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "");

      expect(getBuildReleaseCandidateConfig().mode).toBe("default-legacy-root");
      const defaultItems = getLegacyNavItems();
      expect(defaultItems[0]?.href).toBe("/");
      expect(defaultItems.map((i) => i.href)).toEqual([
        "/",
        "/calendario",
        "/disciplinas",
        "/atividades",
        "/avaliacoes",
        "/estudos",
        "/desempenho",
        "/configuracoes",
      ]);
      expect(isLegacyNavItemActive("/", "/")).toBe(true);
      expect(isLegacyNavItemActive("/", "/legado")).toBe(true);
      expect(getNavItemByPathname("/legado").label).toBe("Hoje");

      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "");
      expect(getLegacyNavItems().map((item) => item.href)).toEqual([
        "/legado", ...defaultItems.slice(1).map((item) => item.href),
      ]);

      // Candidate build switches legacy home entry to /legado while preserving all 7 deep links
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_5_0_RELEASE_CANDIDATE", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW", "1");
      vi.stubEnv("NEXT_PUBLIC_STUDYCORE_IDB_PREVIEW_PORT", "3050");

      expect(getBuildReleaseCandidateConfig().mode).toBe(
        "candidate-root-enabled",
      );
      const candidateItems = getLegacyNavItems();
      expect(candidateItems[0]?.href).toBe("/legado");
      expect(candidateItems.map((i) => i.href)).toEqual([
        "/legado",
        "/calendario",
        "/disciplinas",
        "/atividades",
        "/avaliacoes",
        "/estudos",
        "/desempenho",
        "/configuracoes",
      ]);
      expect(getLegacyNavGroups()[0]?.items[0]?.href).toBe("/legado");
      expect(isLegacyNavItemActive("/legado", "/legado")).toBe(true);
      expect(isLegacyNavItemActive("/disciplinas", "/disciplinas")).toBe(true);
      expect(getNavItemByPathname("/legado").href).toBe("/legado");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});


describe("StudyCore 5.0 released home origin policy", () => {
  it("accepts the canonical HTTPS release, the exact deployment host and development loopback", () => {
    const deploymentHost = "study-core-stage-zpkdxgames-projects.vercel.app";
    for (const allowed of [
      "https://study-core-eight.vercel.app",
      `https://${deploymentHost}`,
      "http://127.0.0.1:3050",
      "http://[::1]:3000",
      "http://localhost:3000",
    ]) {
      expect(evaluateStudyCoreReleaseOrigin(allowed, deploymentHost)).toEqual({
        allowed: true, originLabel: allowed,
      });
    }
  });

  it("fails closed for untrusted hosts, ports and noncanonical origins without relaxing review", () => {
    const deploymentHost = "study-core-stage-zpkdxgames-projects.vercel.app";
    for (const blocked of [
      "null", "https://unknown.vercel.app", "http://study-core-eight.vercel.app",
      "https://study-core-eight.vercel.app:8443",
      "https://study-core-eight.vercel.app.invalid",
      "https://study-core-eight.vercel.app/legado",
      "https://user@study-core-eight.vercel.app",
      "file://localhost",
    ]) {
      expect(evaluateStudyCoreReleaseOrigin(blocked, deploymentHost)).toMatchObject({
        allowed: false, reason: "release-origin-not-allowed",
      });
    }
    expect(evaluateIdbPreviewGuard({
      envEnabled: true,
      protocol: "https:",
      hostname: "study-core-eight.vercel.app",
      port: "",
    }).allowed).toBe(false);
  });
});
