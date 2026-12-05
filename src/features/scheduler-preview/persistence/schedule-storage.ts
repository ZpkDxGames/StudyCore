import { STUDYCORE_STORAGE_KEY } from "@/types";
import { classifyStorageError } from "./adapters";
import {
  CURRENT_SCHEDULE_SCHEMA_VERSION,
  STUDYCORE_RECOVERY_JOURNAL_KEY,
  STUDYCORE_SCHEDULE_STORAGE_KEY,
  STUDYCORE_SCHEDULE_TIME_FORMAT,
  STUDYCORE_SCHEDULE_TIMEZONE,
  type KeyValueStorageAdapter,
  type RawStorageReadResult,
  type RecoveryJournalInspectResult,
  type ScheduleStorageLoadResult,
  type ScheduleStorageSaveResult,
  type StudyCoreScheduleEnvelopeV1,
} from "./types";
import { validateRecoveryJournal, validateScheduleEnvelope } from "./validation";

export const DEFAULT_EMPTY_UPDATED_AT = "2026-12-09T12:00:00.000Z";

/**
 * Creates a clean empty schedule envelope with no automatic fictional/demo items.
 */
export function createEmptyScheduleEnvelope(
  updatedAt: string = DEFAULT_EMPTY_UPDATED_AT,
): StudyCoreScheduleEnvelopeV1 {
  return {
    schemaVersion: CURRENT_SCHEDULE_SCHEMA_VERSION,
    timezone: STUDYCORE_SCHEDULE_TIMEZONE,
    timeFormat: STUDYCORE_SCHEDULE_TIME_FORMAT,
    updatedAt,
    items: [],
  };
}

/**
 * Strictly read-only load of the separate versioned schedule key.
 * Never mutates storage, never seeds demo data, and never overwrites
 * corrupted or unsupported-version payloads.
 */
export function loadScheduleEnvelope(
  adapter: Pick<KeyValueStorageAdapter, "getItem">,
  options: {
    readonly scheduleKey?: string;
    readonly emptyUpdatedAt?: string;
  } = {},
): ScheduleStorageLoadResult {
  const key = options.scheduleKey ?? STUDYCORE_SCHEDULE_STORAGE_KEY;

  let rawPayload: string | null = null;
  try {
    rawPayload = adapter.getItem(key);
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      rawPayload: null,
      errors: [
        "Armazenamento local indisponível ao ler a grade de horários (SecurityError).",
      ],
    };
  }

  if (rawPayload === null) {
    return {
      ok: true,
      envelope: createEmptyScheduleEnvelope(options.emptyUpdatedAt),
      isEmpty: true,
      rawPayload: null,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    return {
      ok: false,
      reason: "corrupted",
      rawPayload,
      errors: [
        "Os dados salvos na grade de horários contêm JSON sintaticamente inválido.",
      ],
    };
  }

  const validation = validateScheduleEnvelope(parsed);
  if (!validation.ok) {
    return {
      ok: false,
      reason:
        validation.reason === "unsupported-version"
          ? "unsupported-version"
          : "corrupted",
      ...(validation.reason === "unsupported-version"
        ? { foundVersion: validation.foundVersion }
        : {}),
      rawPayload,
      errors: validation.errors,
    };
  }

  return {
    ok: true,
    envelope: validation.envelope,
    isEmpty: false,
    rawPayload,
  };
}

/**
 * Validates and persists a StudyCoreScheduleEnvelopeV1 to the injected adapter.
 * Performs zero storage writes if validation fails and surfaces quota-exceeded
 * distinctly from unavailable errors without mutating existing stored data.
 */
export function saveScheduleEnvelope(
  envelope: StudyCoreScheduleEnvelopeV1,
  adapter: Pick<KeyValueStorageAdapter, "setItem">,
  options: {
    readonly scheduleKey?: string;
  } = {},
): ScheduleStorageSaveResult {
  const validation = validateScheduleEnvelope(envelope);
  if (!validation.ok) {
    return {
      ok: false,
      reason: "invalid-data",
      errors: validation.errors,
    };
  }

  const key = options.scheduleKey ?? STUDYCORE_SCHEDULE_STORAGE_KEY;
  const serialized = JSON.stringify(validation.envelope);

  try {
    adapter.setItem(key, serialized);
    return { ok: true, rawPayload: serialized };
  } catch (error) {
    const faultKind = classifyStorageError(error);
    if (faultKind === "quota-exceeded") {
      return {
        ok: false,
        reason: "quota-exceeded",
        errors: [
          "Espaço do armazenamento local esgotado ao salvar a grade. Exporte um backup JSON para proteger seus dados.",
        ],
      };
    }
    return {
      ok: false,
      reason: "unavailable",
      errors: [
        "Não foi possível salvar a grade porque o armazenamento local está indisponível.",
      ],
    };
  }
}

/**
 * Strictly read-only raw read of the legacy studycore:v1 key so callers can
 * inspect byte-for-byte preservation without migrating or mutating it.
 */
export function readRawLegacySnapshot(
  adapter: Pick<KeyValueStorageAdapter, "getItem">,
  legacyKey: string = STUDYCORE_STORAGE_KEY,
): RawStorageReadResult {
  try {
    return {
      ok: true,
      rawPayload: adapter.getItem(legacyKey),
    };
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      error: "Não foi possível ler o armazenamento legado (studycore:v1).",
    };
  }
}

/**
 * Strictly read-only inspection of any pending two-store recovery journal.
 */
export function inspectRecoveryJournal(
  adapter: Pick<KeyValueStorageAdapter, "getItem">,
  recoveryJournalKey: string = STUDYCORE_RECOVERY_JOURNAL_KEY,
): RecoveryJournalInspectResult {
  let rawPayload: string | null = null;
  try {
    rawPayload = adapter.getItem(recoveryJournalKey);
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      rawPayload: null,
      errors: [
        "Não foi possível verificar o registro de recuperação pendente.",
      ],
    };
  }

  if (rawPayload === null) {
    return { ok: true, journal: null };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawPayload);
  } catch {
    return {
      ok: false,
      reason: "corrupted",
      rawPayload,
      errors: [
        "O registro de recuperação pendente contém JSON inválido e não foi apagado automaticamente.",
      ],
    };
  }

  const validation = validateRecoveryJournal(parsed);
  if (!validation.ok) {
    return {
      ok: false,
      reason: "corrupted",
      rawPayload,
      errors: validation.errors,
    };
  }

  return {
    ok: true,
    journal: validation.journal,
  };
}
