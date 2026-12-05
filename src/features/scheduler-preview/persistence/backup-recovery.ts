import {
  CURRENT_SCHEMA_VERSION,
  STUDYCORE_STORAGE_KEY,
  type StudyCoreEnvelope,
} from "@/types";
import { classifyStorageError } from "./adapters";
import {
  inspectRecoveryJournal,
  loadScheduleEnvelope,
  readRawLegacySnapshot,
} from "./schedule-storage";
import {
  CURRENT_RECOVERY_JOURNAL_VERSION,
  FULL_BACKUP_FORMAT_ID,
  FULL_BACKUP_FORMAT_VERSION,
  MAX_SCHEDULE_BACKUP_SIZE_BYTES,
  STUDYCORE_RECOVERY_JOURNAL_KEY,
  STUDYCORE_SCHEDULE_STORAGE_KEY,
  type ApplyRestoreOptions,
  type ApplyRestoreResult,
  type CreateRestorePlanResult,
  type DanglingSubjectReference,
  type ExistingScheduleHealth,
  type ExportFullBackupResult,
  type KeyValueStorageAdapter,
  type LegacyEnvelopeValidator,
  type ParsedBackupPayload,
  type PersistedScheduleItem,
  type RecoverInterruptedRestoreResult,
  type RecoveryStrategy,
  type RestorePlan,
  type RestoreRecoveryJournalV1,
  type ScheduleBackupSummary,
  type StudyCoreFullBackupV5,
  type StudyCoreScheduleEnvelopeV1,
} from "./types";
import {
  isPlainObject,
  isValidIsoTimestamp,
  validateScheduleEnvelope,
} from "./validation";

const ALLOWED_FULL_BACKUP_KEYS = new Set([
  "backupFormat",
  "backupFormatVersion",
  "exportedAt",
  "legacy",
  "schedule",
]);

let planCounter = 0;

function createDeterministicPlanId(nowIso: string): string {
  planCounter += 1;
  return `restore-plan-${nowIso}-${planCounter}`;
}

export function summarizeScheduleItems(
  items: readonly PersistedScheduleItem[],
): ScheduleBackupSummary {
  let recurringClassesCount = 0;
  let studyBlocksCount = 0;
  let allDayDeadlinesCount = 0;

  for (const item of items) {
    if (item.allDay) {
      allDayDeadlinesCount += 1;
    } else if (item.kind === "class" && item.recurrence !== null) {
      recurringClassesCount += 1;
    } else if (item.kind === "study") {
      studyBlocksCount += 1;
    }
  }

  return {
    totalItemsCount: items.length,
    recurringClassesCount,
    studyBlocksCount,
    allDayDeadlinesCount,
  };
}

export function findDanglingSubjectReferences(
  scheduleItems: readonly PersistedScheduleItem[],
  legacyEnvelope: StudyCoreEnvelope,
  source: DanglingSubjectReference["source"],
): readonly DanglingSubjectReference[] {
  const validSubjectIds = new Set(legacyEnvelope.subjects.map((subject) => subject.id));
  const issues: DanglingSubjectReference[] = [];

  for (const item of scheduleItems) {
    if (typeof item.subjectId === "string" && item.subjectId.length > 0) {
      if (!validSubjectIds.has(item.subjectId)) {
        issues.push({
          scheduleItemId: item.id,
          scheduleItemTitle: item.title,
          missingSubjectId: item.subjectId,
          source,
        });
      }
    }
  }

  return issues;
}

/**
 * Exports one JSON full 5.0 backup bundling the legacy studycore:v1 academic
 * envelope and the separate studycore:schedule:v1 envelope.
 * Validates both payloads before serializing.
 */
export function exportFullBackupV5(
  legacyEnvelope: StudyCoreEnvelope,
  scheduleEnvelope: StudyCoreScheduleEnvelopeV1,
  validateLegacyEnvelope: LegacyEnvelopeValidator,
  options: {
    readonly exportedAt?: string;
    readonly dateStamp?: string;
  } = {},
): ExportFullBackupResult {
  const exportedAt = options.exportedAt ?? new Date().toISOString();
  if (!isValidIsoTimestamp(exportedAt)) {
    return {
      ok: false,
      errors: [`exportedAt inválido para exportação: ${exportedAt}.`],
    };
  }

  const legacyValidation = validateLegacyEnvelope(legacyEnvelope);
  if (!legacyValidation.ok) {
    return {
      ok: false,
      errors: legacyValidation.errors.map((err) => `legacy: ${err}`),
    };
  }

  const scheduleValidation = validateScheduleEnvelope(scheduleEnvelope);
  if (!scheduleValidation.ok) {
    return {
      ok: false,
      errors: scheduleValidation.errors.map((err) => `schedule: ${err}`),
    };
  }

  const backup: StudyCoreFullBackupV5 = {
    backupFormat: FULL_BACKUP_FORMAT_ID,
    backupFormatVersion: FULL_BACKUP_FORMAT_VERSION,
    exportedAt,
    legacy: legacyValidation.envelope,
    schedule: scheduleValidation.envelope,
  };

  const dateStamp = options.dateStamp ?? exportedAt.slice(0, 10);
  return {
    ok: true,
    backup,
    json: JSON.stringify(backup, null, 2),
    filename: `studycore-backup-5.0-${dateStamp}.json`,
  };
}

/**
 * Parses and validates either a full StudyCore 5.0 JSON backup or a legacy
 * StudyCore v1 JSON backup using the injected legacy validator as-is.
 * Rejects malformed JSON, invalid dates/times, unknown versions, and
 * mixed-version payloads completely before any restore plan can be built.
 */
export function parseBackupPayload(
  rawJson: string,
  validateLegacyEnvelope: LegacyEnvelopeValidator,
  maxBytes: number = MAX_SCHEDULE_BACKUP_SIZE_BYTES,
): ParsedBackupPayload {
  const byteLength = new TextEncoder().encode(rawJson).byteLength;
  if (byteLength === 0) {
    return {
      ok: false,
      reason: "empty",
      errors: ["O arquivo de backup está vazio."],
    };
  }
  if (byteLength > maxBytes) {
    return {
      ok: false,
      reason: "size-exceeded",
      errors: [
        `O arquivo excede o tamanho máximo permitido de ${Math.round(maxBytes / (1024 * 1024))} MB.`,
      ],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      reason: "invalid-json",
      errors: ["O arquivo selecionado não contém JSON sintaticamente válido."],
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      ok: false,
      reason: "invalid-envelope",
      errors: ["O arquivo não contém um objeto JSON válido do StudyCore."],
    };
  }

  const hasLegacyRootMarker = "schemaVersion" in parsed;
  const hasFullBackupMarker =
    "backupFormat" in parsed || "backupFormatVersion" in parsed;
  const hasNestedBundleKeys = "legacy" in parsed || "schedule" in parsed;

  // Reject mixed-version hybrids (e.g. legacy v1 root mixed with full-backup or schedule keys)
  if (hasLegacyRootMarker && (hasFullBackupMarker || hasNestedBundleKeys)) {
    return {
      ok: false,
      reason: "mixed-version",
      errors: [
        "Backup rejeitado: mistura incompatível de formato legado (schemaVersion na raiz) com campos de backup 5.0.",
      ],
    };
  }

  // Branch A: Full StudyCore 5.0 backup
  if (hasFullBackupMarker || hasNestedBundleKeys) {
    const errors: string[] = [];

    if (parsed.backupFormat !== FULL_BACKUP_FORMAT_ID) {
      return {
        ok: false,
        reason: "invalid-envelope",
        errors: [
          `Formato de backup não reconhecido (${String(parsed.backupFormat)}). Esperado "${FULL_BACKUP_FORMAT_ID}".`,
        ],
      };
    }

    if (parsed.backupFormatVersion !== FULL_BACKUP_FORMAT_VERSION) {
      return {
        ok: false,
        reason: "unsupported-version",
        errors: [
          `Versão de backup completo não suportada (${String(parsed.backupFormatVersion)}). Esperada versão ${FULL_BACKUP_FORMAT_VERSION}.`,
        ],
      };
    }

    for (const key of Object.keys(parsed)) {
      if (!ALLOWED_FULL_BACKUP_KEYS.has(key)) {
        errors.push(`Campo desconhecido no envelope de backup 5.0: "${key}".`);
      }
    }

    if (!isValidIsoTimestamp(parsed.exportedAt)) {
      errors.push(
        `exportedAt inválido no backup 5.0 (${String(parsed.exportedAt)}).`,
      );
    }

    // Check for mixed nested schema versions explicitly before delegating
    if (
      isPlainObject(parsed.legacy) &&
      "schemaVersion" in parsed.legacy &&
      parsed.legacy.schemaVersion !== CURRENT_SCHEMA_VERSION
    ) {
      return {
        ok: false,
        reason: "mixed-version",
        errors: [
          `Backup 5.0 rejeitado: seção legacy possui schemaVersion incompatível (${String(parsed.legacy.schemaVersion)}).`,
        ],
      };
    }

    const legacyValidation = validateLegacyEnvelope(parsed.legacy);
    const scheduleValidation = validateScheduleEnvelope(parsed.schedule);

    if (
      !scheduleValidation.ok &&
      scheduleValidation.reason === "unsupported-version"
    ) {
      return {
        ok: false,
        reason: "mixed-version",
        errors: [
          ...errors,
          ...scheduleValidation.errors.map((err) => `schedule: ${err}`),
        ],
      };
    }

    if (!legacyValidation.ok) {
      errors.push(...legacyValidation.errors.map((err) => `legacy: ${err}`));
    }
    if (!scheduleValidation.ok) {
      errors.push(...scheduleValidation.errors.map((err) => `schedule: ${err}`));
    }

    if (errors.length > 0 || !legacyValidation.ok || !scheduleValidation.ok) {
      const reason =
        !legacyValidation.ok && scheduleValidation.ok
          ? "invalid-legacy"
          : legacyValidation.ok && !scheduleValidation.ok
            ? "invalid-schedule"
            : "invalid-envelope";
      return {
        ok: false,
        reason,
        errors,
      };
    }

    return {
      ok: true,
      kind: "full-v5",
      exportedAt: parsed.exportedAt as string,
      legacy: legacyValidation.envelope,
      legacySummary: legacyValidation.summary,
      schedule: scheduleValidation.envelope,
      scheduleSummary: summarizeScheduleItems(scheduleValidation.envelope.items),
    };
  }

  // Branch B: Legacy-only StudyCore v1 backup
  if (hasLegacyRootMarker) {
    if (parsed.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      return {
        ok: false,
        reason: "unsupported-version",
        errors: [
          `Versão de backup legado não suportada (${String(parsed.schemaVersion)}). Esperada versão ${CURRENT_SCHEMA_VERSION}.`,
        ],
      };
    }

    const legacyValidation = validateLegacyEnvelope(parsed);
    if (!legacyValidation.ok) {
      return {
        ok: false,
        reason: "invalid-legacy",
        errors: legacyValidation.errors,
      };
    }

    return {
      ok: true,
      kind: "legacy-v1",
      legacy: legacyValidation.envelope,
      legacySummary: legacyValidation.summary,
      schedule: null,
      scheduleSummary: null,
    };
  }

  return {
    ok: false,
    reason: "invalid-envelope",
    errors: [
      "O arquivo JSON não corresponde a um backup legado v1 nem a um backup completo 5.0 do StudyCore.",
    ],
  };
}

/**
 * Builds a strictly non-mutating restore preview/plan after validating the
 * entire backup payload and inspecting the current isolated storage state.
 */
export function createRestorePlan(
  rawJson: string,
  adapter: Pick<KeyValueStorageAdapter, "getItem">,
  validateLegacyEnvelope: LegacyEnvelopeValidator,
  options: {
    readonly legacyKey?: string;
    readonly scheduleKey?: string;
    readonly recoveryJournalKey?: string;
    readonly maxBytes?: number;
    readonly nowIso?: string;
  } = {},
): CreateRestorePlanResult {
  const parsed = parseBackupPayload(
    rawJson,
    validateLegacyEnvelope,
    options.maxBytes,
  );
  if (!parsed.ok) {
    return {
      ok: false,
      reason: "parse-failed",
      parseFailureReason: parsed.reason,
      errors: parsed.errors,
    };
  }

  const legacyKey = options.legacyKey ?? STUDYCORE_STORAGE_KEY;
  const scheduleKey = options.scheduleKey ?? STUDYCORE_SCHEDULE_STORAGE_KEY;
  const recoveryJournalKey =
    options.recoveryJournalKey ?? STUDYCORE_RECOVERY_JOURNAL_KEY;
  const nowIso = options.nowIso ?? new Date().toISOString();

  const legacyRead = readRawLegacySnapshot(adapter, legacyKey);
  if (!legacyRead.ok) {
    return {
      ok: false,
      reason: "storage-unavailable",
      errors: [legacyRead.error],
    };
  }

  const scheduleLoad = loadScheduleEnvelope(adapter, { scheduleKey });
  if (!scheduleLoad.ok && scheduleLoad.reason === "unavailable") {
    return {
      ok: false,
      reason: "storage-unavailable",
      errors: scheduleLoad.errors,
    };
  }

  const journalCheck = inspectRecoveryJournal(adapter, recoveryJournalKey);
  if (!journalCheck.ok && journalCheck.reason === "unavailable") {
    return {
      ok: false,
      reason: "storage-unavailable",
      errors: journalCheck.errors,
    };
  }

  let existingScheduleHealth: ExistingScheduleHealth;
  let existingScheduleRaw: string | null;
  let existingValidSchedule: StudyCoreScheduleEnvelopeV1 | null = null;

  if (scheduleLoad.ok) {
    existingScheduleHealth = scheduleLoad.isEmpty ? "empty" : "valid";
    existingScheduleRaw = scheduleLoad.rawPayload;
    existingValidSchedule = scheduleLoad.isEmpty ? null : scheduleLoad.envelope;
  } else if (scheduleLoad.reason === "unsupported-version") {
    existingScheduleHealth = "unsupported-version";
    existingScheduleRaw = scheduleLoad.rawPayload;
  } else {
    existingScheduleHealth = "corrupted";
    existingScheduleRaw = scheduleLoad.rawPayload;
  }

  const warnings: string[] = [];
  let referenceIssues: readonly DanglingSubjectReference[] = [];

  if (parsed.kind === "legacy-v1") {
    warnings.push(
      "Backup legado (v1) sem seção de grade: a grade local atual será preservada intacta (não será apagada).",
    );
    if (existingValidSchedule) {
      referenceIssues = findDanglingSubjectReferences(
        existingValidSchedule.items,
        parsed.legacy,
        "preserved-existing-schedule",
      );
    } else if (
      existingScheduleHealth === "corrupted" ||
      existingScheduleHealth === "unsupported-version"
    ) {
      warnings.push(
        "A grade local atual apresenta erro de leitura ou versão não suportada; ela não será sobrescrita nem inspecionada quanto a vínculos de disciplinas.",
      );
    }
  } else {
    referenceIssues = findDanglingSubjectReferences(
      parsed.schedule.items,
      parsed.legacy,
      "incoming-backup-schedule",
    );
  }

  if (referenceIssues.length > 0) {
    warnings.push(
      `Foram encontradas ${referenceIssues.length} referência(s) de disciplina ausente(s) na grade resultante. Nenhum registro será descartado, mesclado ou remapeado automaticamente.`,
    );
  }

  const hasPendingRecovery =
    (!journalCheck.ok && journalCheck.reason === "corrupted") ||
    (journalCheck.ok && journalCheck.journal !== null);

  if (hasPendingRecovery) {
    warnings.push(
      "Existe um registro de recuperação pendente de uma restauração interrompida anterior. Resolva a recuperação antes de iniciar nova restauração.",
    );
  }

  const status: RestorePlan["status"] = hasPendingRecovery
    ? "blocked-pending-recovery"
    : referenceIssues.length > 0
      ? "pending-review-required"
      : "ready";

  const plan: RestorePlan = {
    planId: createDeterministicPlanId(nowIso),
    createdAt: nowIso,
    backupKind: parsed.kind,
    mode:
      parsed.kind === "legacy-v1"
        ? "legacy-only-preserve-schedule"
        : "full-v5-replace-both",
    status,
    legacySummary: parsed.legacySummary,
    scheduleSummary: parsed.scheduleSummary,
    scheduleAction:
      parsed.kind === "legacy-v1" ? "preserve-existing" : "replace-with-backup",
    existingScheduleHealth,
    referenceIssues,
    warnings,
    expectedSnapshot: {
      legacyRaw: legacyRead.rawPayload,
      scheduleRaw: existingScheduleRaw,
    },
    targetLegacy: parsed.legacy,
    targetSchedule: parsed.schedule,
  };

  return { ok: true, plan };
}

function tryRemoveKey(
  adapter: Pick<KeyValueStorageAdapter, "removeItem">,
  key: string,
): string | null {
  try {
    adapter.removeItem(key);
    return null;
  } catch {
    return `Não foi possível limpar a chave auxiliar "${key}" após a operação.`;
  }
}

function writeOrRemoveRaw(
  adapter: Pick<KeyValueStorageAdapter, "setItem" | "removeItem">,
  key: string,
  value: string | null,
): void {
  if (value === null) {
    adapter.removeItem(key);
  } else {
    adapter.setItem(key, value);
  }
}

/**
 * Applies a previously validated RestorePlan against the injected adapter.
 *
 * Multi-key localStorage is NOT atomic. For two-store restores (full-v5),
 * this function writes an explicit recovery journal first, applies legacy
 * then schedule, automatically rolls back legacy if the schedule write fails,
 * and preserves the recovery journal if rollback itself fails so a subsequent
 * call to recoverInterruptedRestore() can finish rollback or completion cleanly.
 */
export function applyRestorePlan(
  plan: RestorePlan,
  adapter: KeyValueStorageAdapter,
  options: ApplyRestoreOptions = {},
): ApplyRestoreResult {
  if (plan.status === "blocked-pending-recovery") {
    return {
      ok: false,
      reason: "blocked-pending-recovery",
      recoveryState: "untouched",
      journalPreserved: true,
      errors: [
        "Restauração bloqueada: há uma recuperação pendente de uma operação interrompida anterior.",
      ],
    };
  }

  if (plan.referenceIssues.length > 0 && !options.acknowledgeReferenceIssues) {
    return {
      ok: false,
      reason: "unacknowledged-reference-issues",
      recoveryState: "untouched",
      journalPreserved: false,
      errors: [
        `Restauração pendente de decisão explícita: ${plan.referenceIssues.length} compromisso(s) apontam para disciplina(s) ausente(s).`,
      ],
    };
  }

  const legacyKey = options.legacyKey ?? STUDYCORE_STORAGE_KEY;
  const scheduleKey = options.scheduleKey ?? STUDYCORE_SCHEDULE_STORAGE_KEY;
  const recoveryJournalKey =
    options.recoveryJournalKey ?? STUDYCORE_RECOVERY_JOURNAL_KEY;
  const nowIso = options.nowIso ?? new Date().toISOString();

  // Guard 1: verify no pending recovery journal appeared since plan creation
  let existingJournalRaw: string | null;
  try {
    existingJournalRaw = adapter.getItem(recoveryJournalKey);
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      recoveryState: "untouched",
      journalPreserved: false,
      errors: ["Armazenamento indisponível ao verificar o registro de recuperação."],
    };
  }
  if (existingJournalRaw !== null) {
    return {
      ok: false,
      reason: "blocked-pending-recovery",
      recoveryState: "untouched",
      journalPreserved: true,
      errors: [
        "Existe um registro de recuperação pendente no armazenamento. Resolva-o antes de aplicar um novo plano.",
      ],
    };
  }

  // Guard 2: detect stale plans (e.g. concurrent edit or cross-tab write)
  let currentLegacyRaw: string | null;
  let currentScheduleRaw: string | null;
  try {
    currentLegacyRaw = adapter.getItem(legacyKey);
    currentScheduleRaw = adapter.getItem(scheduleKey);
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      recoveryState: "untouched",
      journalPreserved: false,
      errors: [
        "Armazenamento indisponível ao confirmar o estado atual antes da restauração.",
      ],
    };
  }

  if (
    currentLegacyRaw !== plan.expectedSnapshot.legacyRaw ||
    currentScheduleRaw !== plan.expectedSnapshot.scheduleRaw
  ) {
    return {
      ok: false,
      reason: "stale-plan",
      recoveryState: "untouched",
      journalPreserved: false,
      errors: [
        "Plano de restauração desatualizado: o armazenamento foi alterado após a prévia. Gere um novo plano antes de confirmar.",
      ],
    };
  }

  const targetLegacyRaw = JSON.stringify(plan.targetLegacy);

  // Path A: Legacy-only restore (single store write; schedule untouched!)
  if (plan.mode === "legacy-only-preserve-schedule" || plan.targetSchedule === null) {
    try {
      adapter.setItem(legacyKey, targetLegacyRaw);
      return {
        ok: true,
        appliedMode: "legacy-only-preserve-schedule",
        preservedScheduleUntouched: true,
        journalCleanupWarning: null,
      };
    } catch (error) {
      const faultKind = classifyStorageError(error);
      return {
        ok: false,
        reason: faultKind,
        recoveryState: "untouched",
        journalPreserved: false,
        errors: [
          faultKind === "quota-exceeded"
            ? "Espaço esgotado ao restaurar os registros acadêmicos. Nenhum dado anterior foi alterado."
            : "Armazenamento indisponível ao restaurar os registros acadêmicos. Nenhum dado anterior foi alterado.",
        ],
      };
    }
  }

  // Path B: Full 5.0 two-store recoverable apply (journal -> legacy -> schedule -> clear journal)
  const targetScheduleRaw = JSON.stringify(plan.targetSchedule);
  const journal: RestoreRecoveryJournalV1 = {
    journalVersion: CURRENT_RECOVERY_JOURNAL_VERSION,
    planId: plan.planId,
    startedAt: nowIso,
    phase: "applying",
    previousLegacyRaw: plan.expectedSnapshot.legacyRaw,
    previousScheduleRaw: plan.expectedSnapshot.scheduleRaw,
    targetLegacyRaw,
    targetScheduleRaw,
  };

  // Phase 1: persist recovery journal before touching either real key
  try {
    adapter.setItem(recoveryJournalKey, JSON.stringify(journal));
  } catch (error) {
    const faultKind = classifyStorageError(error);
    return {
      ok: false,
      reason: faultKind,
      recoveryState: "untouched",
      journalPreserved: false,
      errors: [
        faultKind === "quota-exceeded"
          ? "Espaço insuficiente para gravar o registro de recuperação antes da restauração. Nenhuma chave de dados foi alterada."
          : "Armazenamento indisponível ao gravar o registro de recuperação. Nenhuma chave de dados foi alterada.",
      ],
    };
  }

  // Phase 2: write legacy key
  try {
    adapter.setItem(legacyKey, targetLegacyRaw);
  } catch (error) {
    const faultKind = classifyStorageError(error);
    const cleanupWarning = tryRemoveKey(adapter, recoveryJournalKey);
    return {
      ok: false,
      reason: faultKind,
      recoveryState: "clean-aborted",
      journalPreserved: cleanupWarning !== null,
      errors: [
        faultKind === "quota-exceeded"
          ? "Espaço esgotado ao gravar studycore:v1. A grade não foi alterada e os registros anteriores foram preservados."
          : "Armazenamento indisponível ao gravar studycore:v1. A grade não foi alterada e os registros anteriores foram preservados.",
        ...(cleanupWarning ? [cleanupWarning] : []),
      ],
    };
  }

  // Phase 3: write schedule key; on failure, roll back legacy key explicitly
  try {
    adapter.setItem(scheduleKey, targetScheduleRaw);
  } catch (error) {
    const writeFault = classifyStorageError(error);

    try {
      writeOrRemoveRaw(adapter, legacyKey, plan.expectedSnapshot.legacyRaw);
      const cleanupWarning = tryRemoveKey(adapter, recoveryJournalKey);
      return {
        ok: false,
        reason: writeFault,
        recoveryState: "rolled-back",
        journalPreserved: cleanupWarning !== null,
        errors: [
          writeFault === "quota-exceeded"
            ? "Espaço esgotado ao gravar a grade (studycore:schedule:v1). Os registros acadêmicos (studycore:v1) foram revertidos ao estado anterior."
            : "Armazenamento indisponível ao gravar a grade (studycore:schedule:v1). Os registros acadêmicos (studycore:v1) foram revertidos ao estado anterior.",
          ...(cleanupWarning ? [cleanupWarning] : []),
        ],
      };
    } catch {
      // Double fault: partial write exists; keep recovery journal intact for explicit recovery
      return {
        ok: false,
        reason: "partial-write-recovery-required",
        recoveryState: "pending-recovery",
        journalPreserved: true,
        errors: [
          "Falha parcial durante a restauração em duas chaves: studycore:v1 foi gravada, studycore:schedule:v1 falhou e a reversão imediata também falhou. O registro de recuperação foi preservado para reversão ou conclusão posterior.",
        ],
      };
    }
  }

  const journalCleanupWarning = tryRemoveKey(adapter, recoveryJournalKey);
  return {
    ok: true,
    appliedMode: "full-v5-replace-both",
    preservedScheduleUntouched: false,
    journalCleanupWarning,
  };
}

/**
 * Resolves a pending recovery journal left by an interrupted or double-faulted
 * two-store restore by either rolling both keys back to their pre-restore
 * snapshots ("rollback") or completing both target writes ("complete").
 */
export function recoverInterruptedRestore(
  adapter: KeyValueStorageAdapter,
  strategy: RecoveryStrategy,
  options: {
    readonly legacyKey?: string;
    readonly scheduleKey?: string;
    readonly recoveryJournalKey?: string;
  } = {},
): RecoverInterruptedRestoreResult {
  const legacyKey = options.legacyKey ?? STUDYCORE_STORAGE_KEY;
  const scheduleKey = options.scheduleKey ?? STUDYCORE_SCHEDULE_STORAGE_KEY;
  const recoveryJournalKey =
    options.recoveryJournalKey ?? STUDYCORE_RECOVERY_JOURNAL_KEY;

  const inspect = inspectRecoveryJournal(adapter, recoveryJournalKey);
  if (!inspect.ok) {
    return {
      ok: false,
      reason:
        inspect.reason === "corrupted" ? "journal-corrupted" : "unavailable",
      errors: inspect.errors,
    };
  }

  if (inspect.journal === null) {
    return {
      ok: true,
      action: "no-pending-journal",
      planId: null,
      journalCleanupWarning: null,
    };
  }

  const journal = inspect.journal;
  const legacyTarget =
    strategy === "rollback"
      ? journal.previousLegacyRaw
      : journal.targetLegacyRaw;
  const scheduleTarget =
    strategy === "rollback"
      ? journal.previousScheduleRaw
      : journal.targetScheduleRaw;

  try {
    writeOrRemoveRaw(adapter, legacyKey, legacyTarget);
    writeOrRemoveRaw(adapter, scheduleKey, scheduleTarget);
  } catch (error) {
    const faultKind = classifyStorageError(error);
    return {
      ok: false,
      reason: faultKind,
      errors: [
        `Não foi possível executar a recuperação (${strategy}) porque o armazenamento retornou ${faultKind}. O registro de recuperação foi mantido intacto.`,
      ],
    };
  }

  const journalCleanupWarning = tryRemoveKey(adapter, recoveryJournalKey);
  return {
    ok: true,
    action: strategy === "rollback" ? "rolled-back" : "completed",
    planId: journal.planId,
    journalCleanupWarning,
  };
}
