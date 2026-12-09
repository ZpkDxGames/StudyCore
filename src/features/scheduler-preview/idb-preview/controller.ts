import {
  canLinkNewRecordToSubject,
  getSubjectDependencyCounts,
  isValidLocalDate,
} from "@/lib/domain";
import {
  CURRENT_SCHEMA_VERSION,
  STUDYCORE_STORAGE_KEY,
  type Assessment,
  type Assignment,
  type AssignmentStatus,
  type CreateAssessmentInput,
  type CreateAssignmentInput,
  type CreateStudySessionInput,
  type CreateSubjectInput,
  type StudyCoreEnvelope,
  type StudySession,
  type Subject,
  type SubjectStatus,
  type UpdateAssessmentInput,
  type UpdateAssignmentInput,
  type UpdateStudySessionInput,
  type UpdateSubjectInput,
} from "@/types";
import { getIsoWeekday } from "../engine/time";
import {
  exportFullBackupV5,
  findDanglingSubjectReferences,
  parseBackupPayload,
} from "../persistence/backup-recovery";
import {
  createFictionalLegacyEnvelope,
  createFictionalScheduleEnvelope,
} from "../persistence/fixtures";
import { createEmptyScheduleEnvelope } from "../persistence/schedule-storage";
import type {
  LegacyEnvelopeValidator,
  PersistedScheduleItem,
  PersistedTimedScheduleItem,
  StudyCoreScheduleEnvelopeV1,
} from "../persistence/types";
import {
  isPlainObject,
  isValidIsoTimestamp,
  validateScheduleEnvelope,
} from "../persistence/validation";
import {
  computeDeterministicTextFingerprint,
  evaluateGuidedTransferDivergence,
  hasAcademicRecords,
  measureUtf8ByteLength,
  summarizeAcademicEnvelope,
  validateGuidedTransferReceipt,
} from "./guided-transfer";
import {
  GUIDED_TRANSFER_RECEIPT_VERSION,
  IDB_PREVIEW_RECORD_VERSION,
  type CheckGuidedTransferDivergenceResult,
  type ConfirmGuidedTransferResult,
  type ExportIdbBackupResult,
  type GuidedTransferPlan,
  type GuidedTransferReceipt,
  type IdbCommitResult,
  type IdbImportPlan,
  type IdbReadResult,
  type IdbReadWithReceiptResult,
  type IdbTransactionMutationDecision,
  type IdbWorkspaceDataOrigin,
  type IdbWorkspaceDriver,
  type IdbWorkspaceSnapshotRecord,
  type InspectGuidedTransferResult,
  type PersistedMoveUndoRecord,
  type PlanIdbImportResult,
  type ReadOnlyLegacySourceReader,
} from "./types";

export interface CreateTimedScheduleInput {
  readonly kind: "class" | "study";
  readonly title: string;
  readonly subjectId?: string;
  readonly date: string;
  /** When provided, a class repeats on its first date's weekday through this date. */
  readonly repeatUntil?: string;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly location?: string;
}

const LOCAL_TIMED_SCHEDULE_ID_PREFIX = "schedule-local-";

export function isLocallyCreatedTimedScheduleItemId(itemId: string): boolean {
  return itemId.startsWith(LOCAL_TIMED_SCHEDULE_ID_PREFIX);
}

const VALID_DATA_ORIGINS = new Set<IdbWorkspaceDataOrigin>([
  "empty",
  "fictional-fixture",
  "imported-legacy",
  "imported-full-v5",
]);

let idbPlanCounter = 0;

function createIdbPlanId(nowIso: string): string {
  idbPlanCounter += 1;
  return `idb-import-plan-${nowIso}-${idbPlanCounter}`;
}

function createGuidedTransferPlanId(nowIso: string): string {
  idbPlanCounter += 1;
  return `guided-transfer-plan-${nowIso}-${idbPlanCounter}`;
}

export function generateStableId(prefix?: string): string {
  const core =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return prefix ? `${prefix}-${core}` : core;
}

export interface PersistedSubjectDependencyCounts {
  readonly assignments: number;
  readonly assessments: number;
  readonly studySessions: number;
  readonly scheduleItems: number;
  readonly total: number;
}

export interface PersistedSubjectDeleteCheck {
  readonly allowed: boolean;
  readonly counts: PersistedSubjectDependencyCounts;
  readonly message: string | null;
}

/**
 * Counts every dependency referencing subjectId across both legacy academic
 * collections (via getSubjectDependencyCounts) and ALL persisted schedule items
 * (both timed and all-day) so deletion can never orphan stored records.
 */
export function checkSubjectDeletionSafety(
  subjectId: string,
  academic: StudyCoreEnvelope,
  schedule: StudyCoreScheduleEnvelopeV1,
): PersistedSubjectDeleteCheck {
  const academicCounts = getSubjectDependencyCounts(subjectId, academic);
  let scheduleItems = 0;
  for (const item of schedule.items) {
    if (typeof item.subjectId === "string" && item.subjectId === subjectId) {
      scheduleItems += 1;
    }
  }

  const counts: PersistedSubjectDependencyCounts = {
    assignments: academicCounts.assignments,
    assessments: academicCounts.assessments,
    studySessions: academicCounts.studySessions,
    scheduleItems,
    total: academicCounts.total + scheduleItems,
  };

  if (counts.total === 0) {
    return { allowed: true, counts, message: null };
  }

  const parts: string[] = [];
  if (counts.scheduleItems > 0) {
    parts.push(`${counts.scheduleItems} bloco(s) na agenda`);
  }
  if (counts.assignments > 0) {
    parts.push(`${counts.assignments} atividade(s)`);
  }
  if (counts.assessments > 0) {
    parts.push(`${counts.assessments} avaliação(ões)`);
  }
  if (counts.studySessions > 0) {
    parts.push(`${counts.studySessions} sessão(ões) de estudo`);
  }

  return {
    allowed: false,
    counts,
    message: `Não é possível excluir esta disciplina porque existem registros associados (${parts.join(", ")}). Arquive a disciplina ou reatribua os vínculos antes de excluir.`,
  };
}

export function createEmptyAcademicEnvelope(): StudyCoreEnvelope {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [],
    assignments: [],
    assessments: [],
    studySessions: [],
    preferences: { theme: "system" },
  };
}

function validateLastMoveRecord(
  input: unknown,
): { readonly ok: true; readonly value: PersistedMoveUndoRecord | null } | { readonly ok: false; readonly error: string } {
  if (input === null) {
    return { ok: true, value: null };
  }
  if (!isPlainObject(input)) {
    return { ok: false, error: "lastMove armazenado não é um objeto válido." };
  }
  if (
    typeof input.itemId !== "string" ||
    input.itemId.trim().length === 0 ||
    typeof input.title !== "string" ||
    input.title.trim().length === 0 ||
    typeof input.date !== "string" ||
    typeof input.previousStartMinutes !== "number" ||
    !Number.isInteger(input.previousStartMinutes) ||
    typeof input.previousEndMinutes !== "number" ||
    !Number.isInteger(input.previousEndMinutes) ||
    typeof input.newStartMinutes !== "number" ||
    !Number.isInteger(input.newStartMinutes) ||
    typeof input.newEndMinutes !== "number" ||
    !Number.isInteger(input.newEndMinutes) ||
    typeof input.committedAtRevision !== "number" ||
    !Number.isInteger(input.committedAtRevision) ||
    input.committedAtRevision < 1
  ) {
    return { ok: false, error: "lastMove armazenado possui campos inválidos." };
  }

  return {
    ok: true,
    value: {
      itemId: input.itemId,
      title: input.title,
      date: input.date,
      previousStartMinutes: input.previousStartMinutes,
      previousEndMinutes: input.previousEndMinutes,
      newStartMinutes: input.newStartMinutes,
      newEndMinutes: input.newEndMinutes,
      committedAtRevision: input.committedAtRevision,
    },
  };
}

export function validateStoredSnapshotRecord(
  raw: unknown,
  validateLegacyEnvelope: LegacyEnvelopeValidator,
):
  | { readonly ok: true; readonly record: IdbWorkspaceSnapshotRecord }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Registro salvo no IndexedDB não é um objeto válido."],
    };
  }

  const errors: string[] = [];
  if (raw.recordVersion !== IDB_PREVIEW_RECORD_VERSION) {
    errors.push(
      `Versão de registro IndexedDB não suportada (${String(raw.recordVersion)}).`,
    );
  }
  if (
    typeof raw.revision !== "number" ||
    !Number.isInteger(raw.revision) ||
    raw.revision < 1
  ) {
    errors.push(`Revisão armazenada inválida (${String(raw.revision)}).`);
  }
  if (!isValidIsoTimestamp(raw.updatedAt)) {
    errors.push(`updatedAt armazenado inválido (${String(raw.updatedAt)}).`);
  }
  if (
    typeof raw.dataOrigin !== "string" ||
    !VALID_DATA_ORIGINS.has(raw.dataOrigin as IdbWorkspaceDataOrigin)
  ) {
    errors.push(`dataOrigin armazenado inválido (${String(raw.dataOrigin)}).`);
  }

  const legacyValidation = validateLegacyEnvelope(raw.academic);
  if (!legacyValidation.ok) {
    errors.push(...legacyValidation.errors.map((e) => `academic: ${e}`));
  }

  const scheduleValidation = validateScheduleEnvelope(raw.schedule);
  if (!scheduleValidation.ok) {
    errors.push(...scheduleValidation.errors.map((e) => `schedule: ${e}`));
  }

  const lastMoveValidation = validateLastMoveRecord(raw.lastMove);
  if (!lastMoveValidation.ok) {
    errors.push(lastMoveValidation.error);
  }

  if (
    errors.length > 0 ||
    !legacyValidation.ok ||
    !scheduleValidation.ok ||
    !lastMoveValidation.ok
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    record: {
      recordVersion: IDB_PREVIEW_RECORD_VERSION,
      revision: raw.revision as number,
      updatedAt: raw.updatedAt as string,
      dataOrigin: raw.dataOrigin as IdbWorkspaceDataOrigin,
      academic: legacyValidation.envelope,
      schedule: scheduleValidation.envelope,
      lastMove: lastMoveValidation.value,
    },
  };
}

/**
 * Isolated single-DB IndexedDB workspace controller.
 *
 * Uses ONE IndexedDB database and ONE readwrite transaction scope for the
 * legacy-shaped academic snapshot, scheduler state, persisted undo metadata,
 * and monotonic shared revision. Never touches window.localStorage or
 * legacy StudyCore keys.
 */
export class IdbPreviewController {
  private readonly driver: IdbWorkspaceDriver;
  private readonly validateLegacyEnvelope: LegacyEnvelopeValidator;

  constructor(
    driver: IdbWorkspaceDriver,
    validateLegacyEnvelope: LegacyEnvelopeValidator,
  ) {
    this.driver = driver;
    this.validateLegacyEnvelope = validateLegacyEnvelope;
  }

  async readCommittedSnapshot(): Promise<IdbReadResult> {
    const rawResult = await this.driver.readSnapshot();
    if (!rawResult.ok) {
      return rawResult;
    }
    if (rawResult.record === null) {
      return { ok: true, record: null };
    }

    const validated = validateStoredSnapshotRecord(
      rawResult.record,
      this.validateLegacyEnvelope,
    );
    if (!validated.ok) {
      return {
        ok: false,
        reason: "invalid-stored-state",
        errors: [
          "O registro persistido no IndexedDB isolado está inválido ou corrompido. Nenhum fallback oculto foi ativado e os dados não foram sobrescritos.",
          ...validated.errors,
        ],
      };
    }

    return { ok: true, record: validated.record };
  }

  async loadFictionalFixture(
    expectedRevision: number,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    const fictionalLegacy = createFictionalLegacyEnvelope("2026-12-09");
    const fictionalSchedule = createFictionalScheduleEnvelope({
      updatedAt: nowIso,
      moveWednesdayStudyBlock: false,
      linkSubjectIds: true,
    });

    return this.driver.runReadWriteTransaction((currentRaw) => {
      let currentRevision = 0;
      if (currentRaw !== null) {
        const validatedCurrent = validateStoredSnapshotRecord(
          currentRaw,
          this.validateLegacyEnvelope,
        );
        if (!validatedCurrent.ok) {
          return {
            action: "abort",
            reason: "invalid-stored-state",
            errors: [
              "Estado atual no IndexedDB inválido; recarregue ou inspecione antes de gravar.",
              ...validatedCurrent.errors,
            ],
          };
        }
        currentRevision = validatedCurrent.record.revision;
      }

      if (currentRevision !== expectedRevision) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision: currentRevision,
          errors: [
            `A revisão do banco isolado mudou (${expectedRevision} → ${currentRevision}) em outra aba. Recarregue antes de carregar a semana fictícia.`,
          ],
        };
      }

      const nextRecord: IdbWorkspaceSnapshotRecord = {
        recordVersion: IDB_PREVIEW_RECORD_VERSION,
        revision: currentRevision + 1,
        updatedAt: nowIso,
        dataOrigin: "fictional-fixture",
        academic: fictionalLegacy,
        schedule: fictionalSchedule,
        lastMove: null,
      };

      const validatedNext = validateStoredSnapshotRecord(
        nextRecord,
        this.validateLegacyEnvelope,
      );
      if (!validatedNext.ok) {
        return {
          action: "abort",
          reason: "invalid-operation",
          errors: validatedNext.errors,
        };
      }

      return { action: "commit", nextRecord: validatedNext.record };
    });
  }

  async clearWorkspace(
    expectedRevision: number,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    const buildClearDecision = (currentRaw: unknown) => {
      let currentRevision = 0;
      if (currentRaw !== null) {
        const validatedCurrent = validateStoredSnapshotRecord(
          currentRaw,
          this.validateLegacyEnvelope,
        );
        if (!validatedCurrent.ok) {
          return {
            action: "abort" as const,
            reason: "invalid-stored-state" as const,
            errors: validatedCurrent.errors,
          };
        }
        currentRevision = validatedCurrent.record.revision;
      }

      if (currentRevision !== expectedRevision) {
        return {
          action: "abort" as const,
          reason: "stale-revision" as const,
          actualRevision: currentRevision,
          errors: [
            `A revisão do banco isolado mudou (${expectedRevision} → ${currentRevision}) em outra aba. Operação cancelada sem perda.`,
          ],
        };
      }

      return {
        action: "commit" as const,
        nextRecord: {
          recordVersion: IDB_PREVIEW_RECORD_VERSION,
          revision: currentRevision + 1,
          updatedAt: nowIso,
          dataOrigin: "empty" as const,
          academic: createEmptyAcademicEnvelope(),
          schedule: createEmptyScheduleEnvelope(nowIso),
          lastMove: null,
        },
      };
    };

    if (this.driver.runReadWriteTransactionWithReceipt) {
      const res = await this.driver.runReadWriteTransactionWithReceipt(
        (currentRaw) => {
          const decision = buildClearDecision(currentRaw);
          if (decision.action === "abort") {
            return decision;
          }
          return {
            action: "commit",
            nextRecord: decision.nextRecord,
            receiptAction: "delete",
          };
        },
      );
      if (res.ok) {
        return { ok: true, record: res.record };
      }
      return {
        ok: false,
        reason:
          res.reason === "already-transferred" ||
          res.reason === "destination-occupied" ||
          res.reason === "source-missing" ||
          res.reason === "source-changed-before-commit" ||
          res.reason === "source-invalid" ||
          res.reason === "source-unavailable"
            ? "invalid-operation"
            : res.reason,
        ...(res.actualRevision !== undefined
          ? { actualRevision: res.actualRevision }
          : {}),
        ...(res.referenceIssues !== undefined
          ? { referenceIssues: res.referenceIssues }
          : {}),
        errors: res.errors,
      };
    }

    return this.driver.runReadWriteTransaction((currentRaw) =>
      buildClearDecision(currentRaw),
    );
  }

  async commitStudyBlockMove(
    expectedRevision: number,
    itemId: string,
    newStartMinutes: number,
    newEndMinutes: number,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    return this.driver.runReadWriteTransaction((currentRaw) => {
      if (currentRaw === null) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision: 0,
          errors: [
            "Nenhum dado persistido encontrado para mover o bloco. Recarregue a prévia.",
          ],
        };
      }

      const validatedCurrent = validateStoredSnapshotRecord(
        currentRaw,
        this.validateLegacyEnvelope,
      );
      if (!validatedCurrent.ok) {
        return {
          action: "abort",
          reason: "invalid-stored-state",
          errors: validatedCurrent.errors,
        };
      }

      const live = validatedCurrent.record;
      if (live.revision !== expectedRevision) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision: live.revision,
          errors: [
            `Outra aba salvou ou restaurou a revisão ${live.revision} (esta tela estava na revisão ${expectedRevision}). O movimento foi cancelado para preservar os dados mais recentes.`,
          ],
        };
      }

      const targetIndex = live.schedule.items.findIndex(
        (item) => item.id === itemId && !item.allDay && item.movable,
      );
      const target = live.schedule.items[targetIndex];
      if (
        targetIndex === -1 ||
        !target ||
        target.allDay ||
        !target.movable ||
        target.date === null
      ) {
        return {
          action: "abort",
          reason: "invalid-operation",
          errors: [
            "O bloco de estudo selecionado não está disponível ou não pode ser movido.",
          ],
        };
      }

      const nextItems: PersistedScheduleItem[] = live.schedule.items.map(
        (item, index) =>
          index === targetIndex && !item.allDay
            ? {
                ...item,
                startMinutes: newStartMinutes,
                endMinutes: newEndMinutes,
              }
            : item,
      );

      const nextSchedule: StudyCoreScheduleEnvelopeV1 = {
        ...live.schedule,
        updatedAt: nowIso,
        items: nextItems,
      };
      const scheduleCheck = validateScheduleEnvelope(nextSchedule);
      if (!scheduleCheck.ok) {
        return {
          action: "abort",
          reason: "invalid-operation",
          errors: scheduleCheck.errors,
        };
      }

      const nextRevision = live.revision + 1;
      const nextRecord: IdbWorkspaceSnapshotRecord = {
        ...live,
        revision: nextRevision,
        updatedAt: nowIso,
        schedule: scheduleCheck.envelope,
        lastMove: {
          itemId: target.id,
          title: target.title,
          date: target.date,
          previousStartMinutes: target.startMinutes,
          previousEndMinutes: target.endMinutes,
          newStartMinutes,
          newEndMinutes,
          committedAtRevision: nextRevision,
        },
      };

      return { action: "commit", nextRecord };
    });
  }

  /**
   * Undoes the last committed move inside ONE readwrite transaction.
   * Requires both live.revision === expectedRevision AND
   * live.lastMove.committedAtRevision === expectedRevision so Undo can NEVER
   * silently overwrite another tab's edit or restore.
   */
  async commitUndoLastMove(
    expectedRevision: number,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    return this.driver.runReadWriteTransaction((currentRaw) => {
      if (currentRaw === null) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision: 0,
          errors: ["Não há estado salvo no IndexedDB para desfazer."],
        };
      }

      const validatedCurrent = validateStoredSnapshotRecord(
        currentRaw,
        this.validateLegacyEnvelope,
      );
      if (!validatedCurrent.ok) {
        return {
          action: "abort",
          reason: "invalid-stored-state",
          errors: validatedCurrent.errors,
        };
      }

      const live = validatedCurrent.record;
      if (live.revision !== expectedRevision) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision: live.revision,
          errors: [
            `Desfazer bloqueado: outra aba avançou a revisão para ${live.revision} (esta ação esperava revisão ${expectedRevision}). Nenhum dado foi sobrescrito.`,
          ],
        };
      }

      const undo = live.lastMove;
      if (!undo || undo.committedAtRevision !== live.revision) {
        return {
          action: "abort",
          reason: "no-undo-available",
          errors: [
            "Não há movimentação reversível correspondente à revisão atual.",
          ],
        };
      }

      const nextItems: PersistedScheduleItem[] = live.schedule.items.map((item) =>
        item.id === undo.itemId && !item.allDay
          ? {
              ...item,
              startMinutes: undo.previousStartMinutes,
              endMinutes: undo.previousEndMinutes,
            }
          : item,
      );

      const nextSchedule: StudyCoreScheduleEnvelopeV1 = {
        ...live.schedule,
        updatedAt: nowIso,
        items: nextItems,
      };
      const scheduleCheck = validateScheduleEnvelope(nextSchedule);
      if (!scheduleCheck.ok) {
        return {
          action: "abort",
          reason: "invalid-operation",
          errors: scheduleCheck.errors,
        };
      }

      return {
        action: "commit",
        nextRecord: {
          ...live,
          revision: live.revision + 1,
          updatedAt: nowIso,
          schedule: scheduleCheck.envelope,
          lastMove: null,
        },
      };
    });
  }

  /**
   * Validates the full/legacy backup JSON and checks subject references against
   * the latest committed IndexedDB revision without mutating any data.
   */
  async planBackupImport(
    rawJson: string,
    options: { readonly nowIso?: string; readonly maxBytes?: number } = {},
  ): Promise<PlanIdbImportResult> {
    const parsed = parseBackupPayload(
      rawJson,
      this.validateLegacyEnvelope,
      options.maxBytes,
    );
    if (!parsed.ok) {
      return {
        ok: false,
        reason: "parse-failed",
        errors: parsed.errors,
      };
    }

    const readRes = await this.readCommittedSnapshot();
    if (!readRes.ok) {
      return {
        ok: false,
        reason: readRes.reason,
        errors: readRes.errors,
      };
    }

    const nowIso = options.nowIso ?? new Date().toISOString();
    const expectedRevision = readRes.record ? readRes.record.revision : 0;
    const currentSchedule = readRes.record
      ? readRes.record.schedule
      : createEmptyScheduleEnvelope(nowIso);

    const warnings: string[] = [];
    const referenceIssues =
      parsed.kind === "legacy-v1"
        ? findDanglingSubjectReferences(
            currentSchedule.items,
            parsed.legacy,
            "preserved-existing-schedule",
          )
        : findDanglingSubjectReferences(
            parsed.schedule.items,
            parsed.legacy,
            "incoming-backup-schedule",
          );

    if (parsed.kind === "legacy-v1") {
      warnings.push(
        "Backup legado (v1): substituirá apenas os registros acadêmicos e preservará a grade atual intacta.",
      );
    } else {
      warnings.push(
        "Backup completo 5.0: substituirá registros acadêmicos e grade somente após sua confirmação explícita.",
      );
    }

    if (referenceIssues.length > 0) {
      warnings.push(
        `Importação bloqueada: ${referenceIssues.length} compromisso(s) na grade ficariam com referência(s) a disciplina(s) ausente(s). Nenhum dado foi alterado.`,
      );
    }

    const plan: IdbImportPlan = {
      planId: createIdbPlanId(nowIso),
      createdAt: nowIso,
      expectedRevision,
      backupKind: parsed.kind,
      mode:
        parsed.kind === "legacy-v1"
          ? "legacy-only-preserve-schedule"
          : "full-v5-replace-both",
      status:
        referenceIssues.length > 0
          ? "rejected-dangling-references"
          : "ready",
      legacySummary: parsed.legacySummary,
      scheduleSummary: parsed.scheduleSummary,
      referenceIssues,
      warnings,
      targetLegacy: parsed.legacy,
      targetSchedule: parsed.schedule,
    };

    return { ok: true, plan };
  }

  /**
   * Commits a previously validated import plan inside ONE readwrite IndexedDB
   * transaction. Rechecks exact revision and dangling references inside the
   * transaction and returns ok:true ONLY when tx.oncomplete fires.
   */
  async confirmBackupImport(
    plan: IdbImportPlan,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    if (plan.status !== "ready" || plan.referenceIssues.length > 0) {
      return {
        ok: false,
        reason: "rejected-dangling-references",
        referenceIssues: plan.referenceIssues,
        errors: [
          "Importação rejeitada: há referências de disciplina ausentes na grade resultante. Nenhum dado foi gravado.",
        ],
      };
    }

    const nowIso = options.nowIso ?? new Date().toISOString();

    return this.driver.runReadWriteTransaction((currentRaw) => {
      let liveRecord: IdbWorkspaceSnapshotRecord | null = null;
      if (currentRaw !== null) {
        const validatedCurrent = validateStoredSnapshotRecord(
          currentRaw,
          this.validateLegacyEnvelope,
        );
        if (!validatedCurrent.ok) {
          return {
            action: "abort",
            reason: "invalid-stored-state",
            errors: validatedCurrent.errors,
          };
        }
        liveRecord = validatedCurrent.record;
      }

      const actualRevision = liveRecord ? liveRecord.revision : 0;
      if (actualRevision !== plan.expectedRevision) {
        return {
          action: "abort",
          reason: "stale-revision",
          actualRevision,
          errors: [
            `Plano de importação obsoleto: a revisão no IndexedDB mudou (${plan.expectedRevision} → ${actualRevision}) antes da confirmação. Ambos os fluxos foram preservados; selecione o arquivo novamente.`,
          ],
        };
      }

      const resultingSchedule: StudyCoreScheduleEnvelopeV1 =
        plan.mode === "legacy-only-preserve-schedule" ||
        plan.targetSchedule === null
          ? liveRecord
            ? liveRecord.schedule
            : createEmptyScheduleEnvelope(nowIso)
          : plan.targetSchedule;

      const danglingInTx = findDanglingSubjectReferences(
        resultingSchedule.items,
        plan.targetLegacy,
        plan.mode === "legacy-only-preserve-schedule"
          ? "preserved-existing-schedule"
          : "incoming-backup-schedule",
      );
      if (danglingInTx.length > 0) {
        return {
          action: "abort",
          reason: "rejected-dangling-references",
          referenceIssues: danglingInTx,
          errors: [
            `Importação rejeitada na transação: ${danglingInTx.length} referência(s) de disciplina ausente(s). Nenhum dado foi gravado.`,
          ],
        };
      }

      const nextRecord: IdbWorkspaceSnapshotRecord = {
        recordVersion: IDB_PREVIEW_RECORD_VERSION,
        revision: actualRevision + 1,
        updatedAt: nowIso,
        dataOrigin:
          plan.mode === "legacy-only-preserve-schedule"
            ? "imported-legacy"
            : "imported-full-v5",
        academic: plan.targetLegacy,
        schedule: resultingSchedule,
        lastMove: null,
      };

      const validatedNext = validateStoredSnapshotRecord(
        nextRecord,
        this.validateLegacyEnvelope,
      );
      if (!validatedNext.ok) {
        return {
          action: "abort",
          reason: "invalid-operation",
          errors: validatedNext.errors,
        };
      }

      return { action: "commit", nextRecord: validatedNext.record };
    });
  }

  private async runRevisionCheckedWorkspaceMutation(
    expectedRevision: number,
    options: {
      readonly nowIso?: string;
      readonly allowUninitialized?: boolean;
      readonly staleMessage: (expected: number, actual: number) => string;
    },
    mutate: (
      live: IdbWorkspaceSnapshotRecord,
      nowIso: string,
    ) =>
      | {
          readonly action: "commit";
          readonly academic: StudyCoreEnvelope;
          readonly schedule?: StudyCoreScheduleEnvelopeV1;
        }
      | {
          readonly action: "abort";
          readonly reason:
            | "rejected-dangling-references"
            | "invalid-operation";
          readonly errors: readonly string[];
        },
  ): Promise<IdbCommitResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    return this.driver.runReadWriteTransaction(
      (currentRaw): IdbTransactionMutationDecision => {
        let live: IdbWorkspaceSnapshotRecord;
        if (currentRaw === null) {
          if (!options.allowUninitialized) {
            return {
              action: "abort",
              reason: expectedRevision === 0 ? "invalid-operation" : "stale-revision",
              actualRevision: 0,
              errors:
                expectedRevision === 0
                  ? [
                      "Ainda não há registros salvos neste workspace para concluir a operação.",
                    ]
                  : [options.staleMessage(expectedRevision, 0)],
            };
          }
          if (expectedRevision !== 0) {
            return {
              action: "abort",
              reason: "stale-revision",
              actualRevision: 0,
              errors: [options.staleMessage(expectedRevision, 0)],
            };
          }
          live = {
            recordVersion: IDB_PREVIEW_RECORD_VERSION,
            revision: 0,
            updatedAt: nowIso,
            dataOrigin: "empty",
            academic: createEmptyAcademicEnvelope(),
            schedule: createEmptyScheduleEnvelope(nowIso),
            lastMove: null,
          };
        } else {
          const validatedCurrent = validateStoredSnapshotRecord(
            currentRaw,
            this.validateLegacyEnvelope,
          );
          if (!validatedCurrent.ok) {
            return {
              action: "abort",
              reason: "invalid-stored-state",
              errors: [
                "Estado atual no IndexedDB inválido; recarregue antes de salvar alterações.",
                ...validatedCurrent.errors,
              ],
            };
          }
          live = validatedCurrent.record;
          if (live.revision !== expectedRevision) {
            return {
              action: "abort",
              reason: "stale-revision",
              actualRevision: live.revision,
              errors: [options.staleMessage(expectedRevision, live.revision)],
            };
          }
        }

        const outcome = mutate(live, nowIso);
        if (outcome.action === "abort") {
          return outcome;
        }

        const nextSchedule = outcome.schedule ?? live.schedule;
        const danglingIssues = findDanglingSubjectReferences(
          nextSchedule.items,
          outcome.academic,
          "preserved-existing-schedule",
        );
        if (danglingIssues.length > 0) {
          return {
            action: "abort",
            reason: "rejected-dangling-references",
            referenceIssues: danglingIssues,
            errors: [
              `Operação rejeitada para evitar referências órfãs na agenda (${danglingIssues.length} vínculo(s) afetado(s)).`,
            ],
          };
        }

        const nextRecord: IdbWorkspaceSnapshotRecord = {
          recordVersion: IDB_PREVIEW_RECORD_VERSION,
          revision: live.revision + 1,
          updatedAt: nowIso,
          dataOrigin: live.dataOrigin,
          academic: outcome.academic,
          schedule: nextSchedule,
          lastMove: null,
        };

        const validatedNext = validateStoredSnapshotRecord(
          nextRecord,
          this.validateLegacyEnvelope,
        );
        if (!validatedNext.ok) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: validatedNext.errors,
          };
        }

        return { action: "commit", nextRecord: validatedNext.record };
      },
    );
  }

  async createTimedScheduleItem(
    input: CreateTimedScheduleInput,
    expectedRevision: number,
    options: { readonly id?: string; readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        allowUninitialized: true,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). Feche o formulário e abra novamente para adicionar o horário.`,
      },
      (live, nowIso) => {
        const id = (options.id ?? generateStableId(`${LOCAL_TIMED_SCHEDULE_ID_PREFIX}${input.kind}`)).trim();
        const title = input.title.trim();
        if (
          !["class", "study"].includes(input.kind) ||
          !title ||
          title.length > 140 ||
          !isValidLocalDate(input.date) ||
          (input.repeatUntil !== undefined &&
            (input.kind !== "class" ||
              !isValidLocalDate(input.repeatUntil) ||
              input.repeatUntil < input.date)) ||
          !Number.isInteger(input.startMinutes) ||
          !Number.isInteger(input.endMinutes) ||
          input.startMinutes < 0 ||
          input.endMinutes > 1440 ||
          input.startMinutes >= input.endMinutes ||
          (input.location?.trim().length ?? 0) > 100 ||
          !id ||
          live.schedule.items.some((item) => item.id === id)
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Confira o nome, as datas e os horários antes de salvar."],
          };
        }

        const subject = live.academic.subjects.find((item) => item.id === input.subjectId);
        if (input.subjectId && (!subject || !canLinkNewRecordToSubject(subject))) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Selecione uma disciplina ativa ou deixe o horário sem disciplina."],
          };
        }

        const weekday = getIsoWeekday(input.date);
        const location = input.location?.trim();
        const item: PersistedTimedScheduleItem = {
          id,
          title,
          subjectLabel: subject?.name.slice(0, 100) ?? (input.kind === "class" ? "Aula" : "Estudo"),
          ...(subject ? { subjectId: subject.id } : {}),
          ...(location ? { location } : {}),
          allDay: false,
          kind: input.kind,
          tone: input.kind === "class" ? "indigo" : "sage",
          date: input.repeatUntil ? null : input.date,
          recurrence: input.repeatUntil
            ? { frequency: "weekly", weekday, startDate: input.date, endDate: input.repeatUntil }
            : null,
          startMinutes: input.startMinutes,
          endMinutes: input.endMinutes,
          movable: input.kind === "study",
        };
        const schedule = validateScheduleEnvelope({
          ...live.schedule,
          updatedAt: nowIso,
          items: [...live.schedule.items, item],
        });
        return schedule.ok
          ? { action: "commit", academic: live.academic, schedule: schedule.envelope }
          : { action: "abort", reason: "invalid-operation", errors: schedule.errors };
      },
    );
  }

  async deleteCreatedTimedScheduleItem(
    itemId: string,
    expectedRevision: number,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A exclusão foi cancelada; confira a agenda atual antes de tentar novamente.`,
      },
      (live, nowIso) => {
        const target = live.schedule.items.find((item) => item.id === itemId);
        if (!target || target.allDay || !isLocallyCreatedTimedScheduleItemId(itemId) ||
          (target.kind !== "study" && target.kind !== "class")) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Esse horário não está disponível para exclusão."],
          };
        }
        return {
          action: "commit",
          academic: live.academic,
          schedule: {
            ...live.schedule,
            updatedAt: nowIso,
            items: live.schedule.items.filter((item) => item.id !== target.id),
          },
        };
      },
    );
  }

  async commitCreateSubject(
    expectedRevision: number,
    input: CreateSubjectInput,
    options: { readonly id?: string; readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        allowUninitialized: true,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A criação da disciplina foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const id = (options.id ?? generateStableId()).trim();
        if (id.length === 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["ID obrigatório para criar a disciplina."],
          };
        }
        if (live.academic.subjects.some((subject) => subject.id === id)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [`Já existe uma disciplina com o ID "${id}".`],
          };
        }

        const trimmedTeacher = input.teacher?.trim();
        const trimmedTerm = input.term?.trim();
        const newSubject: Subject = {
          id,
          name: input.name.trim(),
          color: input.color.trim(),
          ...(trimmedTeacher ? { teacher: trimmedTeacher } : {}),
          ...(trimmedTerm ? { term: trimmedTerm } : {}),
          status: "active",
        };

        return {
          action: "commit",
          academic: {
            ...live.academic,
            subjects: [...live.academic.subjects, newSubject],
          },
        };
      },
    );
  }

  async commitUpdateSubject(
    expectedRevision: number,
    subjectId: string,
    input: UpdateSubjectInput,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A edição da disciplina foi cancelada para preservar os dados mais recentes.`,
      },
      (live, nowIso) => {
        const index = live.academic.subjects.findIndex(
          (subject) => subject.id === subjectId,
        );
        const existing = live.academic.subjects[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe mais nesta revisão."],
          };
        }

        const nextName =
          input.name !== undefined ? input.name.trim() : existing.name;
        const nextColor =
          input.color !== undefined ? input.color.trim() : existing.color;
        const nextTeacher =
          "teacher" in input
            ? input.teacher?.trim() || undefined
            : existing.teacher;
        const nextTerm =
          "term" in input ? input.term?.trim() || undefined : existing.term;
        const nextStatus = input.status ?? existing.status;

        const updatedSubject: Subject = {
          id: existing.id,
          name: nextName,
          color: nextColor,
          ...(nextTeacher ? { teacher: nextTeacher } : {}),
          ...(nextTerm ? { term: nextTerm } : {}),
          status: nextStatus,
        };

        const nextSubjects = live.academic.subjects.map((subject, idx) =>
          idx === index ? updatedSubject : subject,
        );

        let scheduleChanged = false;
        const nextScheduleItems: PersistedScheduleItem[] =
          live.schedule.items.map((item) => {
            if (item.subjectId !== subjectId) {
              return item;
            }
            const nextTitle =
              item.title === existing.name ? updatedSubject.name : item.title;
            if (
              item.subjectLabel === updatedSubject.name &&
              nextTitle === item.title
            ) {
              return item;
            }
            scheduleChanged = true;
            return {
              ...item,
              subjectLabel: updatedSubject.name,
              title: nextTitle,
            };
          });

        const nextSchedule: StudyCoreScheduleEnvelopeV1 = scheduleChanged
          ? {
              ...live.schedule,
              updatedAt: nowIso,
              items: nextScheduleItems,
            }
          : live.schedule;

        return {
          action: "commit",
          academic: {
            ...live.academic,
            subjects: nextSubjects,
          },
          schedule: nextSchedule,
        };
      },
    );
  }

  async commitToggleSubjectArchive(
    expectedRevision: number,
    subjectId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A alteração de arquivamento foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const index = live.academic.subjects.findIndex(
          (subject) => subject.id === subjectId,
        );
        const existing = live.academic.subjects[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe mais nesta revisão."],
          };
        }

        const nextStatus: SubjectStatus =
          existing.status === "archived" ? "active" : "archived";
        const updatedSubject: Subject = {
          ...existing,
          status: nextStatus,
        };
        const nextSubjects: Subject[] = live.academic.subjects.map(
          (subject, idx): Subject => (idx === index ? updatedSubject : subject),
        );

        return {
          action: "commit",
          academic: {
            ...live.academic,
            subjects: nextSubjects,
          },
        };
      },
    );
  }

  async commitDeleteSubject(
    expectedRevision: number,
    subjectId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A exclusão da disciplina foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const existing = live.academic.subjects.find(
          (subject) => subject.id === subjectId,
        );
        if (!existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe mais nesta revisão."],
          };
        }

        const safety = checkSubjectDeletionSafety(
          subjectId,
          live.academic,
          live.schedule,
        );
        if (!safety.allowed) {
          return {
            action: "abort",
            reason: "rejected-dangling-references",
            errors: [
              safety.message ??
                "Não é possível excluir uma disciplina que possui registros associados.",
            ],
          };
        }

        return {
          action: "commit",
          academic: {
            ...live.academic,
            subjects: live.academic.subjects.filter(
              (subject) => subject.id !== subjectId,
            ),
          },
        };
      },
    );
  }

  async commitCreateAssignment(
    expectedRevision: number,
    input: CreateAssignmentInput,
    options: { readonly id?: string; readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A criação da atividade foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const id = (options.id ?? generateStableId()).trim();
        if (id.length === 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["ID obrigatório para criar a atividade."],
          };
        }
        if (live.academic.assignments.some((item) => item.id === id)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [`Já existe uma atividade com o ID "${id}".`],
          };
        }

        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === input.subjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Selecione uma disciplina ativa válida para a atividade."],
          };
        }
        if (!canLinkNewRecordToSubject(targetSubject)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novas atividades. Selecione uma disciplina ativa ou reative a disciplina.",
            ],
          };
        }

        const trimmedDescription = input.description?.trim();
        const newAssignment: Assignment = {
          id,
          subjectId: targetSubject.id,
          title: input.title.trim(),
          dueDate: input.dueDate,
          priority: input.priority,
          status: input.status ?? "pending",
          ...(trimmedDescription ? { description: trimmedDescription } : {}),
        };

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assignments: [...live.academic.assignments, newAssignment],
          },
        };
      },
    );
  }

  async commitUpdateAssignment(
    expectedRevision: number,
    assignmentId: string,
    input: UpdateAssignmentInput,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A edição da atividade foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const index = live.academic.assignments.findIndex(
          (item) => item.id === assignmentId,
        );
        const existing = live.academic.assignments[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A atividade selecionada não existe mais nesta revisão."],
          };
        }

        const nextSubjectId = input.subjectId ?? existing.subjectId;
        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === nextSubjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe nesta revisão."],
          };
        }
        if (
          !canLinkNewRecordToSubject(targetSubject) &&
          targetSubject.id !== existing.subjectId
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novos vínculos de atividades. Selecione uma disciplina ativa.",
            ],
          };
        }

        const nextDescription =
          "description" in input
            ? input.description?.trim() || undefined
            : existing.description;

        const updatedAssignment: Assignment = {
          id: existing.id,
          subjectId: targetSubject.id,
          title:
            input.title !== undefined ? input.title.trim() : existing.title,
          dueDate: input.dueDate ?? existing.dueDate,
          priority: input.priority ?? existing.priority,
          status: input.status ?? existing.status,
          ...(nextDescription ? { description: nextDescription } : {}),
        };

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assignments: live.academic.assignments.map((item, idx) =>
              idx === index ? updatedAssignment : item,
            ),
          },
        };
      },
    );
  }

  async commitToggleAssignmentStatus(
    expectedRevision: number,
    assignmentId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A alteração de status da atividade foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const index = live.academic.assignments.findIndex(
          (item) => item.id === assignmentId,
        );
        const existing = live.academic.assignments[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A atividade selecionada não existe mais nesta revisão."],
          };
        }

        const nextStatus: AssignmentStatus =
          existing.status === "completed" ? "pending" : "completed";
        const updatedAssignment: Assignment = {
          ...existing,
          status: nextStatus,
        };
        const nextAssignments: Assignment[] = live.academic.assignments.map(
          (item, idx): Assignment => (idx === index ? updatedAssignment : item),
        );
        return {
          action: "commit",
          academic: {
            ...live.academic,
            assignments: nextAssignments,
          },
        };
      },
    );
  }

  async commitDeleteAssignment(
    expectedRevision: number,
    assignmentId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A exclusão da atividade foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const exists = live.academic.assignments.some(
          (item) => item.id === assignmentId,
        );
        if (!exists) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A atividade selecionada não existe mais nesta revisão."],
          };
        }

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assignments: live.academic.assignments.filter(
              (item) => item.id !== assignmentId,
            ),
          },
        };
      },
    );
  }

  async commitCreateAssessment(
    expectedRevision: number,
    input: CreateAssessmentInput,
    options: { readonly id?: string; readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A criação da avaliação foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const id = (options.id ?? generateStableId()).trim();
        if (id.length === 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["ID obrigatório para criar a avaliação."],
          };
        }
        if (live.academic.assessments.some((item) => item.id === id)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [`Já existe uma avaliação com o ID "${id}".`],
          };
        }

        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === input.subjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Selecione uma disciplina ativa válida para a avaliação."],
          };
        }
        if (!canLinkNewRecordToSubject(targetSubject)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novas avaliações. Selecione uma disciplina ativa ou reative a disciplina.",
            ],
          };
        }

        const trimmedTitle = input.title.trim();
        if (trimmedTitle.length === 0 || trimmedTitle.length > 140) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              trimmedTitle.length === 0
                ? "O título da avaliação é obrigatório."
                : "O título da avaliação deve ter no máximo 140 caracteres.",
            ],
          };
        }
        if (!isValidLocalDate(input.date)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Data inválida. Use o formato AAAA-MM-DD."],
          };
        }

        const normalizedGrade: number | null =
          input.grade === null
            ? null
            : Object.is(input.grade, -0)
              ? 0
              : input.grade;
        if (
          normalizedGrade !== null &&
          (!Number.isFinite(normalizedGrade) ||
            normalizedGrade < 0 ||
            normalizedGrade > 10)
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A nota deve estar entre 0,00 e 10,00 ou ficar vazia."],
          };
        }
        if (!Number.isFinite(input.weight) || input.weight <= 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["O peso deve ser maior que zero."],
          };
        }

        const newAssessment: Assessment = {
          id,
          subjectId: targetSubject.id,
          title: trimmedTitle,
          date: input.date,
          grade: normalizedGrade,
          weight: input.weight,
        };

        const nextAssessments: Assessment[] = [
          ...live.academic.assessments,
          newAssessment,
        ];

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assessments: nextAssessments,
          },
        };
      },
    );
  }

  async commitUpdateAssessment(
    expectedRevision: number,
    assessmentId: string,
    input: UpdateAssessmentInput,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A edição da avaliação foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const index = live.academic.assessments.findIndex(
          (item) => item.id === assessmentId,
        );
        const existing = live.academic.assessments[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A avaliação selecionada não existe mais nesta revisão."],
          };
        }

        const nextSubjectId = input.subjectId ?? existing.subjectId;
        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === nextSubjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe nesta revisão."],
          };
        }
        if (
          !canLinkNewRecordToSubject(targetSubject) &&
          targetSubject.id !== existing.subjectId
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novos vínculos de avaliações. Selecione uma disciplina ativa.",
            ],
          };
        }

        const nextTitle =
          input.title !== undefined ? input.title.trim() : existing.title;
        if (nextTitle.length === 0 || nextTitle.length > 140) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              nextTitle.length === 0
                ? "O título da avaliação é obrigatório."
                : "O título da avaliação deve ter no máximo 140 caracteres.",
            ],
          };
        }

        const nextDate = input.date ?? existing.date;
        if (!isValidLocalDate(nextDate)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Data inválida. Use o formato AAAA-MM-DD."],
          };
        }

        const nextGrade: number | null =
          "grade" in input && input.grade !== undefined
            ? input.grade === null
              ? null
              : Object.is(input.grade, -0)
                ? 0
                : input.grade
            : existing.grade;
        if (
          nextGrade !== null &&
          (!Number.isFinite(nextGrade) || nextGrade < 0 || nextGrade > 10)
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A nota deve estar entre 0,00 e 10,00 ou ficar vazia."],
          };
        }

        const nextWeight = input.weight ?? existing.weight;
        if (!Number.isFinite(nextWeight) || nextWeight <= 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["O peso deve ser maior que zero."],
          };
        }

        const updatedAssessment: Assessment = {
          id: existing.id,
          subjectId: targetSubject.id,
          title: nextTitle,
          date: nextDate,
          grade: nextGrade,
          weight: nextWeight,
        };

        const nextAssessments: Assessment[] = live.academic.assessments.map(
          (item, idx): Assessment => (idx === index ? updatedAssessment : item),
        );

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assessments: nextAssessments,
          },
        };
      },
    );
  }

  async commitDeleteAssessment(
    expectedRevision: number,
    assessmentId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A exclusão da avaliação foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const exists = live.academic.assessments.some(
          (item) => item.id === assessmentId,
        );
        if (!exists) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A avaliação selecionada não existe mais nesta revisão."],
          };
        }

        const nextAssessments: Assessment[] = live.academic.assessments.filter(
          (item) => item.id !== assessmentId,
        );

        return {
          action: "commit",
          academic: {
            ...live.academic,
            assessments: nextAssessments,
          },
        };
      },
    );
  }

  async commitCreateStudySession(
    expectedRevision: number,
    input: CreateStudySessionInput,
    options: { readonly id?: string; readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). O registro da sessão de estudo foi cancelado para preservar os dados mais recentes.`,
      },
      (live) => {
        const id = (options.id ?? generateStableId()).trim();
        if (id.length === 0) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["ID obrigatório para registrar a sessão de estudo."],
          };
        }
        if (live.academic.studySessions.some((session) => session.id === id)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [`Já existe uma sessão de estudo com o ID "${id}".`],
          };
        }

        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === input.subjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Selecione uma disciplina ativa válida para a sessão de estudo.",
            ],
          };
        }
        if (!canLinkNewRecordToSubject(targetSubject)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novas sessões de estudo. Selecione uma disciplina ativa ou reative a disciplina.",
            ],
          };
        }

        if (!isValidLocalDate(input.date)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Data inválida. Use o formato AAAA-MM-DD."],
          };
        }

        if (
          typeof input.durationMinutes !== "number" ||
          !Number.isInteger(input.durationMinutes) ||
          input.durationMinutes < 1 ||
          input.durationMinutes > 1440
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "A duração deve ser um número inteiro entre 1 e 1440 minutos.",
            ],
          };
        }

        const trimmedNotes = input.notes?.trim();
        if (trimmedNotes !== undefined && trimmedNotes.length > 500) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["As anotações devem ter no máximo 500 caracteres."],
          };
        }

        const newSession: StudySession = {
          id,
          subjectId: targetSubject.id,
          date: input.date,
          durationMinutes: input.durationMinutes,
          ...(trimmedNotes && trimmedNotes.length > 0
            ? { notes: trimmedNotes }
            : {}),
        };

        const nextStudySessions: StudySession[] = [
          ...live.academic.studySessions,
          newSession,
        ];

        return {
          action: "commit",
          academic: {
            ...live.academic,
            studySessions: nextStudySessions,
          },
        };
      },
    );
  }

  async commitUpdateStudySession(
    expectedRevision: number,
    sessionId: string,
    input: UpdateStudySessionInput,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A edição da sessão de estudo foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const index = live.academic.studySessions.findIndex(
          (item) => item.id === sessionId,
        );
        const existing = live.academic.studySessions[index];
        if (index === -1 || !existing) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "A sessão de estudo selecionada não existe mais nesta revisão.",
            ],
          };
        }

        const nextSubjectId = input.subjectId ?? existing.subjectId;
        const targetSubject = live.academic.subjects.find(
          (subject) => subject.id === nextSubjectId,
        );
        if (!targetSubject) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["A disciplina selecionada não existe nesta revisão."],
          };
        }
        if (
          !canLinkNewRecordToSubject(targetSubject) &&
          targetSubject.id !== existing.subjectId
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "Disciplinas arquivadas não aceitam novos vínculos de sessões de estudo. Selecione uma disciplina ativa.",
            ],
          };
        }

        const nextDate = input.date ?? existing.date;
        if (!isValidLocalDate(nextDate)) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: ["Data inválida. Use o formato AAAA-MM-DD."],
          };
        }

        const nextDuration =
          input.durationMinutes !== undefined
            ? input.durationMinutes
            : existing.durationMinutes;
        if (
          typeof nextDuration !== "number" ||
          !Number.isInteger(nextDuration) ||
          nextDuration < 1 ||
          nextDuration > 1440
        ) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "A duração deve ser um número inteiro entre 1 e 1440 minutos.",
            ],
          };
        }

        let nextNotes: string | undefined;
        if ("notes" in input) {
          const trimmed = input.notes?.trim() ?? "";
          if (trimmed.length > 500) {
            return {
              action: "abort",
              reason: "invalid-operation",
              errors: ["As anotações devem ter no máximo 500 caracteres."],
            };
          }
          nextNotes = trimmed.length > 0 ? trimmed : undefined;
        } else {
          nextNotes = existing.notes;
        }

        const updatedSession: StudySession = {
          id: existing.id,
          subjectId: targetSubject.id,
          date: nextDate,
          durationMinutes: nextDuration,
          ...(nextNotes !== undefined ? { notes: nextNotes } : {}),
        };

        const nextStudySessions: StudySession[] =
          live.academic.studySessions.map(
            (item, idx): StudySession =>
              idx === index ? updatedSession : item,
          );

        return {
          action: "commit",
          academic: {
            ...live.academic,
            studySessions: nextStudySessions,
          },
        };
      },
    );
  }

  async commitDeleteStudySession(
    expectedRevision: number,
    sessionId: string,
    options: { readonly nowIso?: string } = {},
  ): Promise<IdbCommitResult> {
    return this.runRevisionCheckedWorkspaceMutation(
      expectedRevision,
      {
        nowIso: options.nowIso,
        staleMessage: (expected, actual) =>
          `Outra aba salvou a revisão #${actual} (esta tela estava na revisão #${expected}). A exclusão da sessão de estudo foi cancelada para preservar os dados mais recentes.`,
      },
      (live) => {
        const exists = live.academic.studySessions.some(
          (item) => item.id === sessionId,
        );
        if (!exists) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: [
              "A sessão de estudo selecionada não existe mais nesta revisão.",
            ],
          };
        }

        const nextStudySessions: StudySession[] =
          live.academic.studySessions.filter((item) => item.id !== sessionId);

        return {
          action: "commit",
          academic: {
            ...live.academic,
            studySessions: nextStudySessions,
          },
        };
      },
    );
  }

  /**
   * Reads ONE consistent committed snapshot from IndexedDB and exports it in
   * the exact external StudyCore 5.0 JSON backup format.
   */
  async exportConsistentBackup(
    options: { readonly exportedAt?: string; readonly dateStamp?: string } = {},
  ): Promise<ExportIdbBackupResult> {
    const readRes = await this.readCommittedSnapshot();
    if (!readRes.ok) {
      return {
        ok: false,
        reason: readRes.reason,
        errors: readRes.errors,
      };
    }
    if (readRes.record === null) {
      return {
        ok: false,
        reason: "empty-workspace",
        errors: [
          "Ainda não há dados persistidos nesta prévia isolada para exportar.",
        ],
      };
    }

    const exported = exportFullBackupV5(
      readRes.record.academic,
      readRes.record.schedule,
      this.validateLegacyEnvelope,
      options,
    );
    if (!exported.ok) {
      return {
        ok: false,
        reason: "validation-failed",
        errors: exported.errors,
      };
    }

    return {
      ok: true,
      json: exported.json,
      filename: exported.filename,
      revision: readRes.record.revision,
    };
  }

  /**
   * Reads and validates both the committed IndexedDB snapshot and the optional
   * guided-transfer receipt in ONE readonly transaction. Performs ZERO
   * localStorage access.
   */
  async readCommittedWorkspaceWithReceipt(): Promise<IdbReadWithReceiptResult> {
    if (!this.driver.readWorkspaceWithReceipt) {
      const snap = await this.readCommittedSnapshot();
      if (!snap.ok) {
        return snap;
      }
      return { ok: true, record: snap.record, receipt: null };
    }

    const rawResult = await this.driver.readWorkspaceWithReceipt();
    if (!rawResult.ok) {
      return rawResult;
    }

    let validatedRecord: IdbWorkspaceSnapshotRecord | null = null;
    if (rawResult.record !== null) {
      const snapCheck = validateStoredSnapshotRecord(
        rawResult.record,
        this.validateLegacyEnvelope,
      );
      if (!snapCheck.ok) {
        return {
          ok: false,
          reason: "invalid-stored-state",
          errors: snapCheck.errors,
        };
      }
      validatedRecord = snapCheck.record;
    }

    let validatedReceipt: GuidedTransferReceipt | null = null;
    if (rawResult.receipt !== null) {
      const receiptCheck = validateGuidedTransferReceipt(rawResult.receipt);
      if (!receiptCheck.ok) {
        return {
          ok: false,
          reason: "invalid-stored-state",
          errors: receiptCheck.errors,
        };
      }
      validatedReceipt = receiptCheck.receipt;
    }

    return {
      ok: true,
      record: validatedRecord,
      receipt: validatedReceipt,
    };
  }

  /**
   * Read-only discovery and validation of studycore:v1 against the committed
   * 5.0 IndexedDB destination. Never writes to localStorage or IndexedDB, never
   * overwrites or auto-merges an occupied destination, and fails closed on
   * invalid/oversized/dangling inputs.
   */
  async inspectGuidedLegacyTransfer(
    legacyReader: ReadOnlyLegacySourceReader,
    options: { readonly nowIso?: string; readonly maxBytes?: number } = {},
  ): Promise<InspectGuidedTransferResult> {
    const nowIso = options.nowIso ?? new Date().toISOString();
    const stateRes = await this.readCommittedWorkspaceWithReceipt();
    if (!stateRes.ok) {
      return {
        status: "destination-error",
        reason: stateRes.reason,
        errors: stateRes.errors,
      };
    }

    const currentRecord = stateRes.record;
    const currentRevision = currentRecord ? currentRecord.revision : 0;

    if (stateRes.receipt !== null) {
      const divergence = evaluateGuidedTransferDivergence(
        stateRes.receipt,
        legacyReader,
        this.validateLegacyEnvelope,
        { nowIso, maxBytes: options.maxBytes },
      );
      return {
        status: "already-transferred",
        receipt: stateRes.receipt,
        divergence,
        currentRevision,
      };
    }

    const rawRead = legacyReader.readRawLegacy();

    // If 5.0 already has academic records, block guided copy without overwriting or auto-merging.
    if (currentRecord && hasAcademicRecords(currentRecord.academic)) {
      let sourceSummary: GuidedTransferPlan["sourceSummary"] | null = null;
      let sourceRawJson: string | null = null;
      let sourceExportJson: string | null = null;
      if (rawRead.ok && rawRead.raw !== null) {
        sourceRawJson = rawRead.raw;
        const parsedPreview = parseBackupPayload(
          rawRead.raw,
          this.validateLegacyEnvelope,
          options.maxBytes,
        );
        if (parsedPreview.ok && parsedPreview.kind === "legacy-v1") {
          sourceSummary = parsedPreview.legacySummary;
          sourceExportJson = JSON.stringify(parsedPreview.legacy, null, 2);
        }
      }
      return {
        status: "destination-occupied",
        currentRevision,
        destinationSummary: summarizeAcademicEnvelope(currentRecord.academic),
        destinationScheduleCount: currentRecord.schedule.items.length,
        sourceSummary,
        sourceRawJson,
        sourceExportJson,
        message:
          "O banco isolado do StudyCore 5.0 já possui registros acadêmicos salvos. Para evitar sobrescrita ou mesclagem automática, a cópia guiada única está bloqueada. Exporte ambos os conjuntos se precisar comparar ou substituir manualmente via backup JSON.",
      };
    }

    if (!rawRead.ok) {
      return {
        status: "source-unavailable",
        currentRevision,
        errors: [rawRead.error],
      };
    }

    if (rawRead.raw === null) {
      return {
        status: "no-source",
        currentRevision,
        message:
          "Nenhum dado legado foi encontrado em studycore:v1 neste navegador. Nenhum registro foi alterado.",
      };
    }

    const parsed = parseBackupPayload(
      rawRead.raw,
      this.validateLegacyEnvelope,
      options.maxBytes,
    );
    if (!parsed.ok) {
      return {
        status: "invalid-source",
        currentRevision,
        sourceRawJson: rawRead.raw,
        errors: parsed.errors,
      };
    }

    if (parsed.kind !== "legacy-v1") {
      return {
        status: "invalid-source",
        currentRevision,
        sourceRawJson: rawRead.raw,
        errors: [
          "A chave studycore:v1 não contém um envelope legado v1 válido. Nenhuma cópia foi executada.",
        ],
      };
    }

    if (!hasAcademicRecords(parsed.legacy)) {
      return {
        status: "empty-source",
        currentRevision,
        sourceRawJson: rawRead.raw,
        message:
          "A chave legada studycore:v1 existe neste navegador, mas está vazia (0 disciplinas, 0 atividades, 0 avaliações, 0 sessões). Não há registros para copiar.",
      };
    }

    const existingSchedule = currentRecord
      ? currentRecord.schedule
      : createEmptyScheduleEnvelope(nowIso);
    const referenceIssues = findDanglingSubjectReferences(
      existingSchedule.items,
      parsed.legacy,
      "preserved-existing-schedule",
    );
    if (referenceIssues.length > 0) {
      return {
        status: "rejected-dangling-references",
        currentRevision,
        sourceSummary: parsed.legacySummary,
        sourceRawJson: rawRead.raw,
        sourceExportJson: JSON.stringify(parsed.legacy, null, 2),
        referenceIssues,
        errors: [
          `Cópia guiada bloqueada: ${referenceIssues.length} compromisso(s) já presentes na grade 5.0 referenciam disciplina(s) ausente(s) no legado studycore:v1. Nenhum dado foi alterado.`,
        ],
      };
    }

    const archivedSubjectsCount = parsed.legacy.subjects.filter(
      (subject) => subject.status === "archived",
    ).length;
    const warnings: string[] = [
      "Cópia única somente leitura: a chave legada studycore:v1 nunca será editada nem removida.",
      "Todos os IDs, referências entre entidades e registros arquivados serão preservados integralmente.",
      existingSchedule.items.length > 0
        ? `A grade atual já presente no 5.0 (${existingSchedule.items.length} compromisso(s)) será preservada intacta.`
        : "O StudyCore 5.0 receberá seus registros acadêmicos em uma única transação atômica no IndexedDB isolado.",
      "Limite entre abas: localStorage e IndexedDB não formam uma transação atômica única, e uma aba legada já aberta não usa bloqueio compartilhado. Antes de gravar, os bytes aprovados de studycore:v1 e a revisão do 5.0 serão revalidados; alterações feitas após a cópia serão detectadas como divergência recuperável sem recópia silenciosa.",
    ];

    const plan: GuidedTransferPlan = {
      planId: createGuidedTransferPlanId(nowIso),
      createdAt: nowIso,
      expectedRevision: currentRevision,
      approvedRawJson: rawRead.raw,
      sourceByteLength: measureUtf8ByteLength(rawRead.raw),
      sourceFingerprint: computeDeterministicTextFingerprint(rawRead.raw),
      sourceSummary: parsed.legacySummary,
      archivedSubjectsCount,
      preservedScheduleItemsCount: existingSchedule.items.length,
      targetLegacy: parsed.legacy,
      legacyExportJson: JSON.stringify(parsed.legacy, null, 2),
      warnings,
    };

    return { status: "ready", plan };
  }

  /**
   * Commits a previously reviewed guided one-time copy into IndexedDB inside
   * ONE atomic readwrite transaction (snapshot + transfer receipt together).
   *
   * Rechecks approved studycore:v1 bytes both before opening the transaction
   * and synchronously inside the transaction callback, rechecks exact
   * destination revision & occupancy, fails closed on any drift/error, and
   * performs an honest post-commit boundary check right after tx.oncomplete.
   */
  async confirmGuidedLegacyTransfer(
    plan: GuidedTransferPlan,
    legacyReader: ReadOnlyLegacySourceReader,
    options: { readonly nowIso?: string; readonly maxBytes?: number } = {},
  ): Promise<ConfirmGuidedTransferResult> {
    if (!this.driver.runReadWriteTransactionWithReceipt) {
      return {
        ok: false,
        reason: "unavailable",
        errors: [
          "Driver IndexedDB atual não oferece suporte à transação atômica com recibo de transferência.",
        ],
      };
    }

    const nowIso = options.nowIso ?? new Date().toISOString();

    // 1. Pre-transaction recheck of exact approved source bytes & validation
    const preRead = legacyReader.readRawLegacy();
    if (!preRead.ok) {
      return {
        ok: false,
        reason: "source-unavailable",
        errors: [preRead.error],
      };
    }
    if (preRead.raw === null) {
      return {
        ok: false,
        reason: "source-missing",
        errors: [
          "Cópia cancelada: a chave legada studycore:v1 foi removida antes da confirmação. Nenhum dado foi gravado no StudyCore 5.0.",
        ],
      };
    }
    if (preRead.raw !== plan.approvedRawJson) {
      return {
        ok: false,
        reason: "source-changed-before-commit",
        errors: [
          "Cópia cancelada: a chave legada studycore:v1 mudou após a revisão. Nenhum dado foi gravado; faça uma nova verificação somente leitura antes de confirmar.",
        ],
      };
    }

    const preParsed = parseBackupPayload(
      preRead.raw,
      this.validateLegacyEnvelope,
      options.maxBytes,
    );
    if (!preParsed.ok || preParsed.kind !== "legacy-v1") {
      return {
        ok: false,
        reason: "source-invalid",
        errors: preParsed.ok
          ? ["A origem studycore:v1 não contém um envelope legado v1 válido."]
          : preParsed.errors,
      };
    }
    if (!hasAcademicRecords(preParsed.legacy)) {
      return {
        ok: false,
        reason: "source-invalid",
        errors: ["A origem studycore:v1 não possui registros acadêmicos para copiar."],
      };
    }

    const validatedLegacy = preParsed.legacy;
    const validatedSummary = preParsed.legacySummary;

    // 2. Single atomic readwrite IndexedDB transaction (snapshot + receipt)
    const txRes = await this.driver.runReadWriteTransactionWithReceipt(
      (currentSnapRaw, currentReceiptRaw) => {
        if (currentReceiptRaw !== null) {
          return {
            action: "abort",
            reason: "already-transferred",
            errors: [
              "A cópia guiada única já foi concluída anteriormente neste banco isolado. Nenhuma sobrescrita ou recópia silenciosa foi executada.",
            ],
          };
        }

        let liveRecord: IdbWorkspaceSnapshotRecord | null = null;
        if (currentSnapRaw !== null) {
          const snapCheck = validateStoredSnapshotRecord(
            currentSnapRaw,
            this.validateLegacyEnvelope,
          );
          if (!snapCheck.ok) {
            return {
              action: "abort",
              reason: "invalid-stored-state",
              errors: snapCheck.errors,
            };
          }
          liveRecord = snapCheck.record;
        }

        const actualRevision = liveRecord ? liveRecord.revision : 0;
        if (actualRevision !== plan.expectedRevision) {
          return {
            action: "abort",
            reason: "stale-revision",
            actualRevision,
            errors: [
              `Revisão do destino mudou antes da confirmação (${plan.expectedRevision} → ${actualRevision}). Nenhum dado foi sobrescrito ou mesclado automaticamente; reavalie o destino.`,
            ],
          };
        }

        if (liveRecord && hasAcademicRecords(liveRecord.academic)) {
          return {
            action: "abort",
            reason: "destination-occupied",
            actualRevision,
            errors: [
              "O banco isolado do StudyCore 5.0 passou a conter registros acadêmicos antes da confirmação. Cópia abortada sem sobrescrita ou mesclagem automática.",
            ],
          };
        }

        const resultingSchedule = liveRecord
          ? liveRecord.schedule
          : createEmptyScheduleEnvelope(nowIso);
        const danglingInTx = findDanglingSubjectReferences(
          resultingSchedule.items,
          validatedLegacy,
          "preserved-existing-schedule",
        );
        if (danglingInTx.length > 0) {
          return {
            action: "abort",
            reason: "rejected-dangling-references",
            referenceIssues: danglingInTx,
            errors: [
              `Cópia abortada na transação: ${danglingInTx.length} compromisso(s) na grade 5.0 ficariam com referência ausente. Nenhum dado foi gravado.`,
            ],
          };
        }

        // Synchronous recheck of approved source bytes right before store.put
        const inTxRead = legacyReader.readRawLegacy();
        if (!inTxRead.ok) {
          return {
            action: "abort",
            reason: "source-unavailable",
            errors: [inTxRead.error],
          };
        }
        if (inTxRead.raw === null) {
          return {
            action: "abort",
            reason: "source-missing",
            errors: [
              "Cópia abortada no momento da gravação: studycore:v1 foi removida antes do commit. Nenhum dado foi gravado.",
            ],
          };
        }
        if (inTxRead.raw !== plan.approvedRawJson) {
          return {
            action: "abort",
            reason: "source-changed-before-commit",
            errors: [
              "Cópia abortada no momento da gravação: studycore:v1 mudou entre a revisão e o commit. Nenhum dado foi gravado; realize nova verificação.",
            ],
          };
        }

        const nextRevision = actualRevision + 1;
        const nextRecord: IdbWorkspaceSnapshotRecord = {
          recordVersion: IDB_PREVIEW_RECORD_VERSION,
          revision: nextRevision,
          updatedAt: nowIso,
          dataOrigin: "imported-legacy",
          academic: validatedLegacy,
          schedule: resultingSchedule,
          lastMove: liveRecord ? liveRecord.lastMove : null,
        };

        const nextReceipt: GuidedTransferReceipt = {
          receiptVersion: GUIDED_TRANSFER_RECEIPT_VERSION,
          transferId: plan.planId,
          copiedAt: nowIso,
          copiedAtRevision: nextRevision,
          sourceStorageKey: STUDYCORE_STORAGE_KEY,
          sourceRawJson: plan.approvedRawJson,
          sourceByteLength: plan.sourceByteLength,
          sourceFingerprint: plan.sourceFingerprint,
          copiedSummary: validatedSummary,
          preservedScheduleItemsCount: resultingSchedule.items.length,
          commitBoundaryDriftDetected: false,
        };

        const snapOut = validateStoredSnapshotRecord(
          nextRecord,
          this.validateLegacyEnvelope,
        );
        if (!snapOut.ok) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: snapOut.errors,
          };
        }

        const receiptOut = validateGuidedTransferReceipt(nextReceipt);
        if (!receiptOut.ok) {
          return {
            action: "abort",
            reason: "invalid-operation",
            errors: receiptOut.errors,
          };
        }

        return {
          action: "commit",
          nextRecord: snapOut.record,
          receiptAction: "put",
          nextReceipt: receiptOut.receipt,
        };
      },
    );

    if (!txRes.ok) {
      return {
        ok: false,
        reason:
          txRes.reason === "no-undo-available"
            ? "invalid-operation"
            : txRes.reason,
        ...(txRes.actualRevision !== undefined
          ? { actualRevision: txRes.actualRevision }
          : {}),
        ...(txRes.referenceIssues !== undefined
          ? { referenceIssues: txRes.referenceIssues }
          : {}),
        errors: txRes.errors,
      };
    }

    if (txRes.receipt === null) {
      return {
        ok: false,
        reason: "invalid-operation",
        errors: [
          "A transação concluiu sem recibo de transferência confirmado.",
        ],
      };
    }

    // 3. Honest post-commit cross-storage boundary check right after tx.oncomplete.
    // localStorage and IndexedDB are separate stores; an already-open legacy tab
    // can write right across the commit boundary without any shared lock.
    const divergence = evaluateGuidedTransferDivergence(
      txRes.receipt,
      legacyReader,
      this.validateLegacyEnvelope,
      {
        nowIso,
        maxBytes: options.maxBytes,
        isCommitBoundaryCheck: true,
      },
    );
    const commitBoundaryDrift = divergence.status !== "in-sync";

    return {
      ok: true,
      record: txRes.record,
      receipt: txRes.receipt,
      commitBoundaryDrift,
      divergence,
    };
  }

  /**
   * Checks whether studycore:v1 has diverged since a previously committed
   * guided transfer. Performs ZERO localStorage reads when no transfer receipt
   * exists in IndexedDB.
   */
  async checkGuidedTransferDivergence(
    legacyReader: ReadOnlyLegacySourceReader,
    options: { readonly nowIso?: string; readonly maxBytes?: number } = {},
  ): Promise<CheckGuidedTransferDivergenceResult> {
    const stateRes = await this.readCommittedWorkspaceWithReceipt();
    if (!stateRes.ok) {
      return {
        status: "destination-error",
        reason: stateRes.reason,
        errors: stateRes.errors,
      };
    }

    const currentRevision = stateRes.record ? stateRes.record.revision : 0;
    if (stateRes.receipt === null) {
      return { status: "not-transferred", currentRevision };
    }

    const report = evaluateGuidedTransferDivergence(
      stateRes.receipt,
      legacyReader,
      this.validateLegacyEnvelope,
      options,
    );
    return {
      status: "checked",
      currentRevision,
      report,
    };
  }
}

/**
 * Test-only synthetic legacy v1 backup fixture (clearly labeled, fictional only).
 */
export function buildSyntheticLegacyV1FixtureJson(
  referenceDate: string = "2026-12-09",
): { readonly filename: string; readonly json: string } {
  const base = createFictionalLegacyEnvelope(referenceDate);
  const legacy: StudyCoreEnvelope = {
    ...base,
    subjects: [
      ...base.subjects,
      {
        id: "00000000-0000-4000-8000-000000000199",
        name: "Redes de Computadores (Fixture QA v1)",
        color: "#0284C7",
        teacher: "Prof. Lucas Ferreira",
        term: "2026.2",
        status: "active",
      },
    ],
  };
  return {
    filename: `studycore-fixture-qa-legado-v1-${referenceDate}.json`,
    json: JSON.stringify(legacy, null, 2),
  };
}

/**
 * Test-only synthetic full 5.0 backup fixture (clearly labeled, fictional only).
 */
export function buildSyntheticFullV5FixtureJson(
  validateLegacyEnvelope: LegacyEnvelopeValidator,
  referenceDate: string = "2026-12-09",
  exportedAt: string = "2026-12-09T15:00:00.000Z",
): { readonly ok: true; readonly filename: string; readonly json: string } | { readonly ok: false; readonly errors: readonly string[] } {
  const base = createFictionalLegacyEnvelope(referenceDate);
  const legacy: StudyCoreEnvelope = {
    ...base,
    subjects: [
      ...base.subjects,
      {
        id: "00000000-0000-4000-8000-000000000198",
        name: "Sistemas Operacionais (Fixture QA 5.0)",
        color: "#7C3AED",
        teacher: "Profa. Beatriz Lima",
        term: "2026.2",
        status: "active",
      },
    ],
  };
  const schedule = createFictionalScheduleEnvelope({
    updatedAt: exportedAt,
    moveWednesdayStudyBlock: true,
    linkSubjectIds: true,
  });

  const exported = exportFullBackupV5(legacy, schedule, validateLegacyEnvelope, {
    exportedAt,
    dateStamp: referenceDate,
  });
  if (!exported.ok) {
    return { ok: false, errors: exported.errors };
  }

  return {
    ok: true,
    filename: `studycore-fixture-qa-completo-5.0-${referenceDate}.json`,
    json: exported.json,
  };
}
