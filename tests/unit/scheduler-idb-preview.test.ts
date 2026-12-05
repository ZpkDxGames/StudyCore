import { describe, expect, it } from "vitest";
import {
  buildSyntheticFullV5FixtureJson,
  buildSyntheticLegacyV1FixtureJson,
  evaluateIdbPreviewGuard,
  IdbPreviewController,
  InMemoryTransactionalIdbDriver,
} from "@/features/scheduler-preview/idb-preview";
import {
  createFictionalLegacyEnvelope,
  FICTIONAL_SUBJECT_IDS,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "@/features/scheduler-preview/persistence";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";

const FIXED_NOW = "2026-12-09T15:30:00.000Z";

describe("StudyCore 5.0 Slice 03 hard origin & build guard", () => {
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
});
