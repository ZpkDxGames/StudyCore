import type { ImportSummary, StudyCoreEnvelope } from "@/types";
import type {
  DanglingSubjectReference,
  ScheduleBackupSummary,
  StudyCoreScheduleEnvelopeV1,
} from "../persistence/types";
import type { CivilDate } from "../types";

export const IDB_PREVIEW_DB_NAME = "studycore-5-0-isolated-preview" as const;
export const IDB_PREVIEW_DB_VERSION = 1 as const;
export const IDB_PREVIEW_STORE_NAME = "workspace" as const;
export const IDB_PREVIEW_SNAPSHOT_KEY = "snapshot" as const;
export const IDB_PREVIEW_RECORD_VERSION = 1 as const;
export const IDB_PREVIEW_HINT_CHANNEL = "studycore:idb-preview:hints" as const;

export type IdbWorkspaceDataOrigin =
  | "empty"
  | "fictional-fixture"
  | "imported-legacy"
  | "imported-full-v5";

export interface PersistedMoveUndoRecord {
  readonly itemId: string;
  readonly title: string;
  readonly date: CivilDate;
  readonly previousStartMinutes: number;
  readonly previousEndMinutes: number;
  readonly newStartMinutes: number;
  readonly newEndMinutes: number;
  /** Exact revision written by the move commit; undo requires matching revision. */
  readonly committedAtRevision: number;
}

export interface IdbWorkspaceSnapshotRecord {
  readonly recordVersion: typeof IDB_PREVIEW_RECORD_VERSION;
  /** Monotonic shared revision checked and incremented inside one readwrite tx. */
  readonly revision: number;
  readonly updatedAt: string;
  readonly dataOrigin: IdbWorkspaceDataOrigin;
  readonly academic: StudyCoreEnvelope;
  readonly schedule: StudyCoreScheduleEnvelopeV1;
  readonly lastMove: PersistedMoveUndoRecord | null;
}

export type IdbDriverErrorReason =
  | "unavailable"
  | "unsupported-version"
  | "quota-exceeded"
  | "aborted"
  | "invalid-stored-state"
  | "stale-revision";

export type IdbReadResult =
  | {
      readonly ok: true;
      readonly record: IdbWorkspaceSnapshotRecord | null;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "unavailable"
        | "unsupported-version"
        | "aborted"
        | "invalid-stored-state";
      readonly errors: readonly string[];
    };

export type IdbTransactionMutationDecision =
  | {
      readonly action: "commit";
      readonly nextRecord: IdbWorkspaceSnapshotRecord;
    }
  | {
      readonly action: "abort";
      readonly reason:
        | "stale-revision"
        | "invalid-stored-state"
        | "rejected-dangling-references"
        | "no-undo-available"
        | "invalid-operation";
      readonly actualRevision?: number;
      readonly referenceIssues?: readonly DanglingSubjectReference[];
      readonly errors: readonly string[];
    };

export type IdbCommitResult =
  | {
      readonly ok: true;
      readonly record: IdbWorkspaceSnapshotRecord;
    }
  | {
      readonly ok: false;
      readonly reason:
        | IdbDriverErrorReason
        | "rejected-dangling-references"
        | "no-undo-available"
        | "invalid-operation";
      readonly actualRevision?: number;
      readonly referenceIssues?: readonly DanglingSubjectReference[];
      readonly errors: readonly string[];
    };

/**
 * Minimal atomic IndexedDB workspace driver contract.
 * Implemented by BrowserIndexedDbDriver (real window.indexedDB) and
 * InMemoryTransactionalIdbDriver (deterministic race/abort verification).
 */
export interface IdbWorkspaceDriver {
  readonly kind: "browser-indexeddb" | "in-memory-idb";
  readSnapshot(): Promise<IdbReadResult>;
  runReadWriteTransaction(
    transform: (
      current: unknown,
    ) => IdbTransactionMutationDecision,
  ): Promise<IdbCommitResult>;
  close?(): void;
}

export interface IdbImportPlan {
  readonly planId: string;
  readonly createdAt: string;
  readonly expectedRevision: number;
  readonly backupKind: "legacy-v1" | "full-v5";
  readonly mode: "legacy-only-preserve-schedule" | "full-v5-replace-both";
  readonly status: "ready" | "rejected-dangling-references";
  readonly legacySummary: ImportSummary;
  readonly scheduleSummary: ScheduleBackupSummary | null;
  readonly referenceIssues: readonly DanglingSubjectReference[];
  readonly warnings: readonly string[];
  readonly targetLegacy: StudyCoreEnvelope;
  readonly targetSchedule: StudyCoreScheduleEnvelopeV1 | null;
}

export type PlanIdbImportResult =
  | {
      readonly ok: true;
      readonly plan: IdbImportPlan;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "parse-failed"
        | "unavailable"
        | "unsupported-version"
        | "aborted"
        | "invalid-stored-state";
      readonly errors: readonly string[];
    };

export type ExportIdbBackupResult =
  | {
      readonly ok: true;
      readonly json: string;
      readonly filename: string;
      readonly revision: number;
    }
  | {
      readonly ok: false;
      readonly reason:
        | "empty-workspace"
        | "unavailable"
        | "unsupported-version"
        | "aborted"
        | "invalid-stored-state"
        | "validation-failed";
      readonly errors: readonly string[];
    };

export interface RevisionHintMessage {
  readonly type: "revision-committed";
  readonly revision: number;
  readonly senderId: string;
}
