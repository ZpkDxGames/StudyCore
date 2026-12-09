import { describe, expect, it } from "vitest";
import {
  detectConflictsForDay,
  expandScheduleForDate,
} from "@/features/scheduler-preview/engine/conflicts";
import {
  IdbPreviewController,
  type CreateTimedScheduleInput,
} from "@/features/scheduler-preview/idb-preview/controller";
import { InMemoryTransactionalIdbDriver } from "@/features/scheduler-preview/idb-preview/driver";
import { DEFAULT_LEGACY_ENVELOPE_VALIDATOR } from "@/features/scheduler-preview/persistence/legacy-validator-bridge";

const classInput = {
  title: "Aula fictícia",
  kind: "class",
  date: "2026-12-08",
  repeatUntil: "2026-12-22",
  startMinutes: 600,
  endMinutes: 660,
} satisfies CreateTimedScheduleInput;
const studyInput = {
  title: "Estudo fictício",
  kind: "study",
  date: "2026-12-08",
  startMinutes: 630,
  endMinutes: 690,
} satisfies CreateTimedScheduleInput;

function setup() {
  const driver = new InMemoryTransactionalIdbDriver();
  const makeTab = () => new IdbPreviewController(driver, DEFAULT_LEGACY_ENVELOPE_VALIDATOR);
  return { driver, makeTab };
}

describe("StudyCore 5.0 persistent schedule creation", () => {
  it("saves a weekly class and a movable study block, expands them, and supports conflict resolution", async () => {
    const { makeTab } = setup();
    const tab = makeTab();
    expect(await tab.createTimedScheduleItem(classInput, 0, { id: "class-qa" })).toMatchObject({
      ok: true,
      record: { revision: 1 },
    });
    expect(await tab.createTimedScheduleItem(studyInput, 1, { id: "study-qa" })).toMatchObject({
      ok: true,
      record: { revision: 2 },
    });
    const reloaded = await makeTab().readCommittedSnapshot();
    expect(reloaded).toMatchObject({ ok: true, record: { revision: 2 } });
    if (!reloaded.ok || !reloaded.record) throw new Error("Missing saved schedule");
    const { items } = reloaded.record.schedule;
    expect(expandScheduleForDate(items, "2026-12-15").timed.map((event) => event.itemId)).toEqual(["class-qa"]);
    expect(expandScheduleForDate(items, "2026-12-29").timed).toEqual([]);
    expect(detectConflictsForDay(expandScheduleForDate(items, classInput.date).timed)).toHaveLength(1);
    const moved = await tab.commitStudyBlockMove(2, "study-qa", 690, 750);
    expect(moved).toMatchObject({ ok: true, record: { revision: 3, lastMove: { itemId: "study-qa" } } });
    if (!moved.ok) throw new Error("Missing moved study block");
    expect(detectConflictsForDay(expandScheduleForDate(moved.record.schedule.items, classInput.date).timed)).toEqual([]);
  });

  it("rejects invalid hours, end date and subject references without writing", async () => {
    const { driver, makeTab } = setup();
    const tab = makeTab();
    for (const input of [
      { ...classInput, endMinutes: 599 },
      { ...classInput, repeatUntil: "2026-12-07" },
      { ...classInput, subjectId: "non-existent" },
      { ...studyInput, repeatUntil: "2026-12-22" },
    ]) {
      expect(await tab.createTimedScheduleItem(input, 0)).toMatchObject({
        ok: false,
        reason: "invalid-operation",
      });
    }
    expect(driver.getStats().commits).toBe(0);
  });

  it("rejects a stale creation from another tab without overwriting records", async () => {
    const { driver, makeTab } = setup();
    const [first, stale] = [makeTab(), makeTab()];
    const result = await first.createTimedScheduleItem(classInput, 0);
    expect(result.ok).toBe(true);
    expect(await stale.createTimedScheduleItem(studyInput, 0)).toMatchObject({
      ok: false,
      reason: "stale-revision",
      actualRevision: 1,
    });
    expect(driver.getStats().commits).toBe(1);
    expect(await stale.readCommittedSnapshot()).toMatchObject({
      ok: true,
      record: { revision: 1, schedule: { items: [expect.objectContaining({ title: classInput.title })] } },
    });
  });

  it("cancels stale deletion and removes only the explicitly created series", async () => {
    const { driver, makeTab } = setup();
    const tab = makeTab();
    const created = await tab.createTimedScheduleItem(classInput, 0);
    if (!created.ok) throw new Error("Missing saved class");
    const [newClass] = created.record.schedule.items;
    if (!newClass) throw new Error("Missing class item");
    const independent = await tab.createTimedScheduleItem(studyInput, 1, { id: "historic-study" });
    expect(independent.ok).toBe(true);
    expect(await tab.deleteCreatedTimedScheduleItem(newClass.id, 1)).toMatchObject({
      ok: false, reason: "stale-revision", actualRevision: 2,
    });
    expect(await tab.deleteCreatedTimedScheduleItem("historic-study", 2)).toMatchObject({
      ok: false, reason: "invalid-operation",
    });
    const removed = await tab.deleteCreatedTimedScheduleItem(newClass.id, 2);
    expect(removed).toMatchObject({ ok: true, record: { revision: 3, schedule: { items: [expect.objectContaining({ id: "historic-study" })] } } });
    expect(driver.getStats().commits).toBe(3);
  });

});
