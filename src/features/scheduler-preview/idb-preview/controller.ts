import { CURRENT_SCHEMA_VERSION, type StudyCoreEnvelope } from "@/types";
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
  StudyCoreScheduleEnvelopeV1,
} from "../persistence/types";
import {
  isPlainObject,
  isValidIsoTimestamp,
  validateScheduleEnvelope,
} from "../persistence/validation";
import {
  IDB_PREVIEW_RECORD_VERSION,
  type ExportIdbBackupResult,
  type IdbCommitResult,
  type IdbImportPlan,
  type IdbReadResult,
  type IdbWorkspaceDataOrigin,
  type IdbWorkspaceDriver,
  type IdbWorkspaceSnapshotRecord,
  type PersistedMoveUndoRecord,
  type PlanIdbImportResult,
} from "./types";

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
            errors: validatedCurrent.errors,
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
            `A revisão do banco isolado mudou (${expectedRevision} → ${currentRevision}) em outra aba. Operação cancelada sem perda.`,
          ],
        };
      }

      return {
        action: "commit",
        nextRecord: {
          recordVersion: IDB_PREVIEW_RECORD_VERSION,
          revision: currentRevision + 1,
          updatedAt: nowIso,
          dataOrigin: "empty",
          academic: createEmptyAcademicEnvelope(),
          schedule: createEmptyScheduleEnvelope(nowIso),
          lastMove: null,
        },
      };
    });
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
