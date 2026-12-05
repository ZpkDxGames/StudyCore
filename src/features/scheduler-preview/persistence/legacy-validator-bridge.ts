import { validateStudyCoreEnvelope } from "@/lib/validation";
import type { StudyCoreEnvelope } from "@/types";
import {
  createRestorePlan,
  exportFullBackupV5,
  parseBackupPayload,
} from "./backup-recovery";
import type {
  CreateRestorePlanResult,
  ExportFullBackupResult,
  KeyValueStorageAdapter,
  LegacyEnvelopeValidator,
  ParsedBackupPayload,
  StudyCoreScheduleEnvelopeV1,
} from "./types";

/**
 * Direct reference to the existing StudyCore v1 legacy validator (zero fork).
 * Kept in a dedicated bridge module so pure-Node/offline harnesses can inject
 * validators while Vitest and future Next.js UI wiring reuse the exact Zod validator.
 */
export const DEFAULT_LEGACY_ENVELOPE_VALIDATOR: LegacyEnvelopeValidator =
  validateStudyCoreEnvelope;

export function exportFullBackupWithLegacyValidator(
  legacyEnvelope: StudyCoreEnvelope,
  scheduleEnvelope: StudyCoreScheduleEnvelopeV1,
  options?: Parameters<typeof exportFullBackupV5>[3],
): ExportFullBackupResult {
  return exportFullBackupV5(
    legacyEnvelope,
    scheduleEnvelope,
    DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    options,
  );
}

export function parseBackupPayloadWithLegacyValidator(
  rawJson: string,
  maxBytes?: number,
): ParsedBackupPayload {
  return parseBackupPayload(rawJson, DEFAULT_LEGACY_ENVELOPE_VALIDATOR, maxBytes);
}

export function createRestorePlanWithLegacyValidator(
  rawJson: string,
  adapter: Pick<KeyValueStorageAdapter, "getItem">,
  options?: Parameters<typeof createRestorePlan>[3],
): CreateRestorePlanResult {
  return createRestorePlan(
    rawJson,
    adapter,
    DEFAULT_LEGACY_ENVELOPE_VALIDATOR,
    options,
  );
}
