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

export const IDB_PREVIEW_TRANSFER_RECEIPT_KEY =
  "guided-transfer-receipt" as const;
export const GUIDED_TRANSFER_RECEIPT_VERSION = 1 as const;

export interface GuidedTransferReceipt {
  readonly receiptVersion: typeof GUIDED_TRANSFER_RECEIPT_VERSION;
  readonly transferId: string;
  readonly copiedAt: string;
  readonly copiedAtRevision: number;
  readonly sourceStorageKey: "studycore:v1";
  readonly sourceRawJson: string;
  readonly sourceByteLength: number;
  readonly sourceFingerprint: string;
  readonly copiedSummary: ImportSummary;
  readonly preservedScheduleItemsCount: number;
  readonly commitBoundaryDriftDetected: boolean;
}

export type LegacyRawReadResult =
  | {
      readonly ok: true;
      readonly raw: string | null;
    }
  | {
      readonly ok: false;
      readonly reason: "unavailable";
      readonly error: string;
    };

/**
 * Strictly read-only legacy source reader contract.
 * Exposes NO write, remove, or clear methods so guided transfer code can never
 * mutate or delete studycore:v1.
 */
export interface ReadOnlyLegacySourceReader {
  readRawLegacy(): LegacyRawReadResult;
}

export type IdbReadWithReceiptResult =
  | {
      readonly ok: true;
      readonly record: IdbWorkspaceSnapshotRecord | null;
      readonly receipt: GuidedTransferReceipt | null;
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

export type IdbTransactionWithReceiptDecision =
  | {
      readonly action: "commit";
      readonly nextRecord: IdbWorkspaceSnapshotRecord;
      readonly receiptAction: "keep" | "put" | "delete";
      readonly nextReceipt?: GuidedTransferReceipt;
    }
  | {
      readonly action: "abort";
      readonly reason:
        | "stale-revision"
        | "invalid-stored-state"
        | "rejected-dangling-references"
        | "no-undo-available"
        | "invalid-operation"
        | "already-transferred"
        | "destination-occupied"
        | "source-missing"
        | "source-changed-before-commit"
        | "source-invalid"
        | "source-unavailable";
      readonly actualRevision?: number;
      readonly referenceIssues?: readonly DanglingSubjectReference[];
      readonly errors: readonly string[];
    };

export type IdbCommitWithReceiptResult =
  | {
      readonly ok: true;
      readonly record: IdbWorkspaceSnapshotRecord;
      readonly receipt: GuidedTransferReceipt | null;
    }
  | {
      readonly ok: false;
      readonly reason:
        | IdbDriverErrorReason
        | "rejected-dangling-references"
        | "no-undo-available"
        | "invalid-operation"
        | "already-transferred"
        | "destination-occupied"
        | "source-missing"
        | "source-changed-before-commit"
        | "source-invalid"
        | "source-unavailable";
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
  readWorkspaceWithReceipt?(): Promise<IdbReadWithReceiptResult>;
  runReadWriteTransactionWithReceipt?(
    transform: (
      currentSnapshot: unknown,
      currentReceipt: unknown,
    ) => IdbTransactionWithReceiptDecision,
  ): Promise<IdbCommitWithReceiptResult>;
  close?(): void;
}

export interface GuidedTransferPlan {
  readonly planId: string;
  readonly createdAt: string;
  readonly expectedRevision: number;
  readonly approvedRawJson: string;
  readonly sourceByteLength: number;
  readonly sourceFingerprint: string;
  readonly sourceSummary: ImportSummary;
  readonly archivedSubjectsCount: number;
  readonly preservedScheduleItemsCount: number;
  readonly targetLegacy: StudyCoreEnvelope;
  readonly legacyExportJson: string;
  readonly warnings: readonly string[];
}

export type GuidedTransferDivergenceStatus =
  | "in-sync"
  | "diverged-modified"
  | "diverged-commit-boundary"
  | "diverged-corrupted"
  | "diverged-removed"
  | "source-unavailable";

export interface GuidedTransferDivergenceReport {
  readonly status: GuidedTransferDivergenceStatus;
  readonly checkedAt: string;
  readonly receipt: GuidedTransferReceipt;
  readonly currentRawJson: string | null;
  readonly currentByteLength: number | null;
  readonly currentFingerprint: string | null;
  readonly currentSummary: ImportSummary | null;
  readonly validationErrors: readonly string[];
  readonly message: string;
}

export type InspectGuidedTransferResult =
  | {
      readonly status: "ready";
      readonly plan: GuidedTransferPlan;
    }
  | {
      readonly status: "already-transferred";
      readonly receipt: GuidedTransferReceipt;
      readonly divergence: GuidedTransferDivergenceReport;
      readonly currentRevision: number;
    }
  | {
      readonly status: "destination-occupied";
      readonly currentRevision: number;
      readonly destinationSummary: ImportSummary;
      readonly destinationScheduleCount: number;
      readonly sourceSummary: ImportSummary | null;
      readonly sourceRawJson: string | null;
      readonly sourceExportJson: string | null;
      readonly message: string;
    }
  | {
      readonly status: "no-source";
      readonly currentRevision: number;
      readonly message: string;
    }
  | {
      readonly status: "empty-source";
      readonly currentRevision: number;
      readonly sourceRawJson: string;
      readonly message: string;
    }
  | {
      readonly status: "invalid-source";
      readonly currentRevision: number;
      readonly sourceRawJson: string;
      readonly errors: readonly string[];
    }
  | {
      readonly status: "rejected-dangling-references";
      readonly currentRevision: number;
      readonly sourceSummary: ImportSummary;
      readonly sourceRawJson: string;
      readonly sourceExportJson: string;
      readonly referenceIssues: readonly DanglingSubjectReference[];
      readonly errors: readonly string[];
    }
  | {
      readonly status: "source-unavailable";
      readonly currentRevision: number;
      readonly errors: readonly string[];
    }
  | {
      readonly status: "destination-error";
      readonly reason:
        | "unavailable"
        | "unsupported-version"
        | "aborted"
        | "invalid-stored-state";
      readonly errors: readonly string[];
    };

export type ConfirmGuidedTransferResult =
  | {
      readonly ok: true;
      readonly record: IdbWorkspaceSnapshotRecord;
      readonly receipt: GuidedTransferReceipt;
      readonly commitBoundaryDrift: boolean;
      readonly divergence: GuidedTransferDivergenceReport;
    }
  | {
      readonly ok: false;
      readonly reason:
        | IdbDriverErrorReason
        | "rejected-dangling-references"
        | "invalid-operation"
        | "already-transferred"
        | "destination-occupied"
        | "source-missing"
        | "source-changed-before-commit"
        | "source-invalid"
        | "source-unavailable";
      readonly actualRevision?: number;
      readonly referenceIssues?: readonly DanglingSubjectReference[];
      readonly errors: readonly string[];
    };

export type CheckGuidedTransferDivergenceResult =
  | {
      readonly status: "not-transferred";
      readonly currentRevision: number;
    }
  | {
      readonly status: "checked";
      readonly currentRevision: number;
      readonly report: GuidedTransferDivergenceReport;
    }
  | {
      readonly status: "destination-error";
      readonly reason:
        | "unavailable"
        | "unsupported-version"
        | "aborted"
        | "invalid-stored-state";
      readonly errors: readonly string[];
    };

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
