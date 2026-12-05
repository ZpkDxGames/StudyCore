import type {
  ImportSummary,
  ImportValidationResult,
  StudyCoreEnvelope,
} from "@/types";
import type { AllDayScheduleItem, TimedScheduleItem } from "../types";

export const STUDYCORE_SCHEDULE_STORAGE_KEY = "studycore:schedule:v1" as const;
export const CURRENT_SCHEDULE_SCHEMA_VERSION = 1 as const;
export const STUDYCORE_SCHEDULE_TIMEZONE = "America/Sao_Paulo" as const;
export const STUDYCORE_SCHEDULE_TIME_FORMAT = "24h" as const;

export const FULL_BACKUP_FORMAT_ID = "studycore-full-backup" as const;
export const FULL_BACKUP_FORMAT_VERSION = 5 as const;

/**
 * Journal key used exclusively to make two-store restores explicitly
 * recoverable when writing across separate storage keys.
 */
export const STUDYCORE_RECOVERY_JOURNAL_KEY = "studycore:recovery:v1" as const;
export const CURRENT_RECOVERY_JOURNAL_VERSION = 1 as const;

export const MAX_SCHEDULE_BACKUP_SIZE_BYTES = 5 * 1024 * 1024;

/**
 * Storage adapter boundary so Slice 02A never activates code against real
 * browser window.localStorage and every fault mode can be deterministically tested.
 */
export interface KeyValueStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Injected legacy validator contract matching validateStudyCoreEnvelope from
 * src/lib/validation/schemas.ts as-is, without forking the legacy schema.
 */
export type LegacyEnvelopeValidator = (input: unknown) => ImportValidationResult;

export interface PersistedTimedScheduleItem extends TimedScheduleItem {
  /** Optional link to a legacy StudyCore Subject.id in studycore:v1. */
  readonly subjectId?: string | null;
}

export interface PersistedAllDayScheduleItem extends AllDayScheduleItem {
  /** Optional link to a legacy StudyCore Subject.id in studycore:v1. */
  readonly subjectId?: string | null;
}

export type PersistedScheduleItem =
  | PersistedTimedScheduleItem
  | PersistedAllDayScheduleItem;

export interface StudyCoreScheduleEnvelopeV1 {
  readonly schemaVersion: typeof CURRENT_SCHEDULE_SCHEMA_VERSION;
  readonly timezone: typeof STUDYCORE_SCHEDULE_TIMEZONE;
  readonly timeFormat: typeof STUDYCORE_SCHEDULE_TIME_FORMAT;
  readonly updatedAt: string;
  readonly items: readonly PersistedScheduleItem[];
}

export type ScheduleValidationResult =
  | {
      readonly ok: true;
      readonly envelope: StudyCoreScheduleEnvelopeV1;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-format" | "unsupported-version";
      readonly foundVersion?: unknown;
      readonly errors: readonly string[];
    };

export type ScheduleStorageLoadResult =
  | {
      readonly ok: true;
      readonly envelope: StudyCoreScheduleEnvelopeV1;
      readonly isEmpty: boolean;
      readonly rawPayload: string | null;
    }
  | {
      readonly ok: false;
      readonly reason: "unavailable" | "corrupted" | "unsupported-version";
      readonly foundVersion?: unknown;
      readonly rawPayload: string | null;
      readonly errors: readonly string[];
    };

export type ScheduleStorageSaveResult =
  | {
      readonly ok: true;
      readonly rawPayload: string;
    }
  | {
      readonly ok: false;
      readonly reason: "invalid-data" | "quota-exceeded" | "unavailable";
      readonly errors: readonly string[];
    };

export type RawStorageReadResult =
  | {
      readonly ok: true;
      readonly rawPayload: string | null;
    }
  | {
      readonly ok: false;
      readonly reason: "unavailable";
      readonly error: string;
    };

export interface StudyCoreFullBackupV5 {
  readonly backupFormat: typeof FULL_BACKUP_FORMAT_ID;
  readonly backupFormatVersion: typeof FULL_BACKUP_FORMAT_VERSION;
  readonly exportedAt: string;
  readonly legacy: StudyCoreEnvelope;
  readonly schedule: StudyCoreScheduleEnvelopeV1;
}

export type ExportFullBackupResult =
  | {
      readonly ok: true;
      readonly backup: StudyCoreFullBackupV5;
      readonly json: string;
      readonly filename: string;
    }
  | {
      readonly ok: false;
      readonly errors: readonly string[];
    };

export interface ScheduleBackupSummary {
  readonly totalItemsCount: number;
  readonly recurringClassesCount: number;
  readonly studyBlocksCount: number;
  readonly allDayDeadlinesCount: number;
}

export type ParsedBackupPayload =
  | {
      readonly ok: true;
      readonly kind: "legacy-v1";
      readonly legacy: StudyCoreEnvelope;
      readonly legacySummary: ImportSummary;
      readonly schedule: null;
      readonly scheduleSummary: null;
    }
  | {
      readonly ok: true;
      readonly kind: "full-v5";
      readonly exportedAt: string;
      readonly legacy: StudyCoreEnvelope;
      readonly legacySummary: ImportSummary;
      readonly schedule: StudyCoreScheduleEnvelopeV1;
      readonly scheduleSummary: ScheduleBackupSummary;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "empty"
        | "size-exceeded"
        | "invalid-json"
        | "unsupported-version"
        | "mixed-version"
        | "invalid-legacy"
        | "invalid-schedule"
        | "invalid-envelope";
      readonly errors: readonly string[];
    };

export interface DanglingSubjectReference {
  readonly scheduleItemId: string;
  readonly scheduleItemTitle: string;
  readonly missingSubjectId: string;
  readonly source: "preserved-existing-schedule" | "incoming-backup-schedule";
}

export interface StorageKeySnapshot {
  readonly legacyRaw: string | null;
  readonly scheduleRaw: string | null;
}

export type ExistingScheduleHealth =
  | "empty"
  | "valid"
  | "corrupted"
  | "unsupported-version"
  | "unavailable";

export interface RestorePlan {
  readonly planId: string;
  readonly createdAt: string;
  readonly backupKind: "legacy-v1" | "full-v5";
  readonly mode: "legacy-only-preserve-schedule" | "full-v5-replace-both";
  readonly status:
    | "ready"
    | "pending-review-required"
    | "blocked-pending-recovery";
  readonly legacySummary: ImportSummary;
  readonly scheduleSummary: ScheduleBackupSummary | null;
  readonly scheduleAction: "preserve-existing" | "replace-with-backup";
  readonly existingScheduleHealth: ExistingScheduleHealth;
  readonly referenceIssues: readonly DanglingSubjectReference[];
  readonly warnings: readonly string[];
  readonly expectedSnapshot: StorageKeySnapshot;
  readonly targetLegacy: StudyCoreEnvelope;
  readonly targetSchedule: StudyCoreScheduleEnvelopeV1 | null;
}

export type CreateRestorePlanResult =
  | {
      readonly ok: true;
      readonly plan: RestorePlan;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "parse-failed"
        | "storage-unavailable";
      readonly parseFailureReason?: Extract<ParsedBackupPayload, { ok: false }>["reason"];
      readonly errors: readonly string[];
    };

export interface RestoreRecoveryJournalV1 {
  readonly journalVersion: typeof CURRENT_RECOVERY_JOURNAL_VERSION;
  readonly planId: string;
  readonly startedAt: string;
  readonly phase: "applying";
  readonly previousLegacyRaw: string | null;
  readonly previousScheduleRaw: string | null;
  readonly targetLegacyRaw: string;
  readonly targetScheduleRaw: string;
}

export type RecoveryJournalInspectResult =
  | {
      readonly ok: true;
      readonly journal: RestoreRecoveryJournalV1 | null;
    }
  | {
      readonly ok: false;
      readonly reason: "unavailable" | "corrupted";
      readonly rawPayload: string | null;
      readonly errors: readonly string[];
    };

export interface ApplyRestoreOptions {
  /**
   * Must be explicitly set true by future confirmed UI flows when
   * plan.referenceIssues is non-empty; otherwise apply refuses to mutate.
   */
  readonly acknowledgeReferenceIssues?: boolean;
  readonly legacyKey?: string;
  readonly scheduleKey?: string;
  readonly recoveryJournalKey?: string;
  readonly nowIso?: string;
}

export type ApplyRestoreResult =
  | {
      readonly ok: true;
      readonly appliedMode: RestorePlan["mode"];
      readonly preservedScheduleUntouched: boolean;
      readonly journalCleanupWarning: string | null;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "blocked-pending-recovery"
        | "unacknowledged-reference-issues"
        | "stale-plan"
        | "quota-exceeded"
        | "unavailable"
        | "partial-write-recovery-required";
      readonly recoveryState:
        | "untouched"
        | "clean-aborted"
        | "rolled-back"
        | "pending-recovery";
      readonly journalPreserved: boolean;
      readonly errors: readonly string[];
    };

export type RecoveryStrategy = "rollback" | "complete";

export type RecoverInterruptedRestoreResult =
  | {
      readonly ok: true;
      readonly action: "no-pending-journal" | "rolled-back" | "completed";
      readonly planId: string | null;
      readonly journalCleanupWarning: string | null;
    }
  | {
      readonly ok: false;
      readonly reason: "journal-corrupted" | "quota-exceeded" | "unavailable";
      readonly errors: readonly string[];
    };
