import { createDemoEnvelope } from "@/lib/domain/demo-data";
import type { StudyCoreEnvelope } from "@/types";
import {
  createFictionalWeekFixture,
  FIXTURE_TODAY,
  WEDNESDAY_LAB_ITEM_ID,
  WEDNESDAY_STUDY_BLOCK_ITEM_ID,
} from "../engine/fixture";
import {
  CURRENT_SCHEDULE_SCHEMA_VERSION,
  STUDYCORE_SCHEDULE_TIME_FORMAT,
  STUDYCORE_SCHEDULE_TIMEZONE,
  type PersistedScheduleItem,
  type StudyCoreScheduleEnvelopeV1,
} from "./types";

/** Stable fictional subject IDs matching createDemoEnvelope in src/lib/domain/demo-data.ts */
export const FICTIONAL_SUBJECT_IDS = {
  calculus: "00000000-0000-4000-8000-000000000101",
  dataStructures: "00000000-0000-4000-8000-000000000102",
  softwareEngineering: "00000000-0000-4000-8000-000000000103",
  databases: "00000000-0000-4000-8000-000000000104",
  archivedAlgorithms: "00000000-0000-4000-8000-000000000105",
} as const;

export function createFictionalLegacyEnvelope(
  referenceDate: string = FIXTURE_TODAY,
): StudyCoreEnvelope {
  return createDemoEnvelope(referenceDate);
}

/**
 * Maps the Slice 01 fictional timetable into a persisted v1 schedule envelope
 * with optional links to fictional legacy subjects (Calculus II, Data Structures, Databases).
 */
export function createFictionalScheduleEnvelope(
  options: {
    readonly updatedAt?: string;
    readonly moveWednesdayStudyBlock?: boolean;
    readonly linkSubjectIds?: boolean;
  } = {},
): StudyCoreScheduleEnvelopeV1 {
  const updatedAt = options.updatedAt ?? "2026-12-09T12:00:00.000Z";
  const linkSubjectIds = options.linkSubjectIds ?? true;

  const baseItems = createFictionalWeekFixture();
  const items: PersistedScheduleItem[] = baseItems.map((item) => {
    let subjectId: string | null | undefined = undefined;
    if (linkSubjectIds) {
      if (item.subjectLabel === "Cálculo II") {
        subjectId = FICTIONAL_SUBJECT_IDS.calculus;
      } else if (item.subjectLabel === "Estruturas de Dados") {
        subjectId = FICTIONAL_SUBJECT_IDS.dataStructures;
      } else if (item.subjectLabel === "Banco de Dados") {
        subjectId = FICTIONAL_SUBJECT_IDS.databases;
      } else {
        subjectId = null;
      }
    }

    if (
      options.moveWednesdayStudyBlock &&
      !item.allDay &&
      item.id === WEDNESDAY_STUDY_BLOCK_ITEM_ID
    ) {
      return {
        ...item,
        ...(subjectId !== undefined ? { subjectId } : {}),
        startMinutes: 16 * 60, // 16:00
        endMinutes: 17 * 60 + 30, // 17:30
      };
    }

    if (item.allDay) {
      return {
        ...item,
        ...(subjectId !== undefined ? { subjectId } : {}),
      };
    }

    return {
      ...item,
      ...(subjectId !== undefined ? { subjectId } : {}),
    };
  });

  return {
    schemaVersion: CURRENT_SCHEDULE_SCHEMA_VERSION,
    timezone: STUDYCORE_SCHEDULE_TIMEZONE,
    timeFormat: STUDYCORE_SCHEDULE_TIME_FORMAT,
    updatedAt,
    items,
  };
}

export { WEDNESDAY_LAB_ITEM_ID, WEDNESDAY_STUDY_BLOCK_ITEM_ID };
