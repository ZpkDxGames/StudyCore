import {
  STUDYCORE_STORAGE_KEY,
  type ImportSummary,
  type StudyCoreEnvelope,
} from "@/types";
import { parseBackupPayload } from "../persistence/backup-recovery";
import {
  MAX_SCHEDULE_BACKUP_SIZE_BYTES,
  type LegacyEnvelopeValidator,
} from "../persistence/types";
import { isPlainObject, isValidIsoTimestamp } from "../persistence/validation";
import {
  GUIDED_TRANSFER_RECEIPT_VERSION,
  type GuidedTransferDivergenceReport,
  type GuidedTransferReceipt,
  type LegacyRawReadResult,
  type ReadOnlyLegacySourceReader,
} from "./types";

const UTF8_ENCODER = new TextEncoder();

export function measureUtf8ByteLength(value: string): number {
  return UTF8_ENCODER.encode(value).byteLength;
}

/**
 * Deterministic 128-bit dual FNV-1a hex fingerprint for display and audit logs.
 * Exact equality checks always compare the full raw UTF-16 string alongside this digest.
 */
export function computeDeterministicTextFingerprint(value: string): string {
  const bytes = UTF8_ENCODER.encode(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  let h3 = 0x6c62272e;
  let h4 = 0x9e3779b1;

  for (let i = 0; i < bytes.length; i += 1) {
    const b = bytes[i] ?? 0;
    h1 ^= b;
    h1 = Math.imul(h1, 0x01000193);

    h2 ^= b ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);

    h3 = Math.imul(h3 ^ b, 0x85ebca6b);
    h4 = Math.imul(h4 ^ (b + ((i * 31) & 0xff)), 0xc2b2ae35);
  }

  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return `fnv128:${hex(h1)}${hex(h2)}${hex(h3)}${hex(h4)}`;
}

export function summarizeAcademicEnvelope(
  envelope: StudyCoreEnvelope,
): ImportSummary {
  return {
    subjectsCount: envelope.subjects.length,
    assignmentsCount: envelope.assignments.length,
    assessmentsCount: envelope.assessments.length,
    studySessionsCount: envelope.studySessions.length,
  };
}

export function hasAcademicRecords(
  envelope: StudyCoreEnvelope | null | undefined,
): boolean {
  if (!envelope) {
    return false;
  }
  return (
    envelope.subjects.length > 0 ||
    envelope.assignments.length > 0 ||
    envelope.assessments.length > 0 ||
    envelope.studySessions.length > 0
  );
}

/**
 * Browser read-only reader for the unchanged legacy studycore:v1 key.
 * Intentionally exposes ONLY readRawLegacy() — never writes, removes, or clears localStorage.
 */
export function createBrowserReadOnlyLegacySourceReader(): ReadOnlyLegacySourceReader {
  return {
    readRawLegacy(): LegacyRawReadResult {
      if (typeof window === "undefined") {
        return {
          ok: false,
          reason: "unavailable",
          error:
            "Armazenamento local indisponível durante renderização no servidor.",
        };
      }
      try {
        const storage = window.localStorage;
        if (!storage || typeof storage.getItem !== "function") {
          return {
            ok: false,
            reason: "unavailable",
            error: "Armazenamento local (localStorage) indisponível neste navegador.",
          };
        }
        const raw = storage.getItem(STUDYCORE_STORAGE_KEY);
        return { ok: true, raw };
      } catch {
        return {
          ok: false,
          reason: "unavailable",
          error:
            "Não foi possível ler studycore:v1 no armazenamento local (SecurityError ou bloqueio do navegador).",
        };
      }
    },
  };
}

/**
 * Deterministic in-memory read-only reader for unit/integration rehearsal tests.
 */
export function createInMemoryReadOnlyLegacySourceReader(
  getRaw: () => LegacyRawReadResult,
): ReadOnlyLegacySourceReader {
  return {
    readRawLegacy(): LegacyRawReadResult {
      return getRaw();
    },
  };
}

function validateImportSummary(
  input: unknown,
): { readonly ok: true; readonly value: ImportSummary } | { readonly ok: false; readonly error: string } {
  if (!isPlainObject(input)) {
    return { ok: false, error: "copiedSummary do recibo de transferência é inválido." };
  }
  const fields = [
    "subjectsCount",
    "assignmentsCount",
    "assessmentsCount",
    "studySessionsCount",
  ] as const;
  for (const field of fields) {
    const val = input[field];
    if (typeof val !== "number" || !Number.isInteger(val) || val < 0) {
      return {
        ok: false,
        error: `copiedSummary.${field} inválido no recibo de transferência.`,
      };
    }
  }
  return {
    ok: true,
    value: {
      subjectsCount: input.subjectsCount as number,
      assignmentsCount: input.assignmentsCount as number,
      assessmentsCount: input.assessmentsCount as number,
      studySessionsCount: input.studySessionsCount as number,
    },
  };
}

export function validateGuidedTransferReceipt(
  raw: unknown,
):
  | { readonly ok: true; readonly receipt: GuidedTransferReceipt }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isPlainObject(raw)) {
    return {
      ok: false,
      errors: ["Recibo de transferência guiada armazenado não é um objeto válido."],
    };
  }

  const errors: string[] = [];
  if (raw.receiptVersion !== GUIDED_TRANSFER_RECEIPT_VERSION) {
    errors.push(
      `Versão do recibo de transferência não suportada (${String(raw.receiptVersion)}).`,
    );
  }
  if (typeof raw.transferId !== "string" || raw.transferId.trim().length === 0) {
    errors.push("transferId inválido no recibo de transferência.");
  }
  if (!isValidIsoTimestamp(raw.copiedAt)) {
    errors.push(`copiedAt inválido no recibo de transferência (${String(raw.copiedAt)}).`);
  }
  if (
    typeof raw.copiedAtRevision !== "number" ||
    !Number.isInteger(raw.copiedAtRevision) ||
    raw.copiedAtRevision < 1
  ) {
    errors.push("copiedAtRevision inválido no recibo de transferência.");
  }
  if (raw.sourceStorageKey !== STUDYCORE_STORAGE_KEY) {
    errors.push("sourceStorageKey inválido no recibo de transferência.");
  }
  if (typeof raw.sourceRawJson !== "string" || raw.sourceRawJson.length === 0) {
    errors.push("sourceRawJson inválido no recibo de transferência.");
  }
  if (
    typeof raw.sourceByteLength !== "number" ||
    !Number.isInteger(raw.sourceByteLength) ||
    raw.sourceByteLength < 0
  ) {
    errors.push("sourceByteLength inválido no recibo de transferência.");
  }
  if (
    typeof raw.sourceFingerprint !== "string" ||
    raw.sourceFingerprint.trim().length === 0
  ) {
    errors.push("sourceFingerprint inválido no recibo de transferência.");
  }
  if (
    typeof raw.preservedScheduleItemsCount !== "number" ||
    !Number.isInteger(raw.preservedScheduleItemsCount) ||
    raw.preservedScheduleItemsCount < 0
  ) {
    errors.push("preservedScheduleItemsCount inválido no recibo de transferência.");
  }
  if (typeof raw.commitBoundaryDriftDetected !== "boolean") {
    errors.push("commitBoundaryDriftDetected inválido no recibo de transferência.");
  }

  const summaryCheck = validateImportSummary(raw.copiedSummary);
  if (!summaryCheck.ok) {
    errors.push(summaryCheck.error);
  }

  if (errors.length > 0 || !summaryCheck.ok) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    receipt: {
      receiptVersion: GUIDED_TRANSFER_RECEIPT_VERSION,
      transferId: raw.transferId as string,
      copiedAt: raw.copiedAt as string,
      copiedAtRevision: raw.copiedAtRevision as number,
      sourceStorageKey: STUDYCORE_STORAGE_KEY,
      sourceRawJson: raw.sourceRawJson as string,
      sourceByteLength: raw.sourceByteLength as number,
      sourceFingerprint: raw.sourceFingerprint as string,
      copiedSummary: summaryCheck.value,
      preservedScheduleItemsCount: raw.preservedScheduleItemsCount as number,
      commitBoundaryDriftDetected: raw.commitBoundaryDriftDetected as boolean,
    },
  };
}

/**
 * Compares the live read-only studycore:v1 bytes against the exact committed
 * transfer receipt. Never writes to localStorage or IndexedDB, and never
 * silently recopies or merges diverging data.
 */
export function evaluateGuidedTransferDivergence(
  receipt: GuidedTransferReceipt,
  legacyReader: ReadOnlyLegacySourceReader,
  validateLegacyEnvelope: LegacyEnvelopeValidator,
  options: {
    readonly nowIso?: string;
    readonly maxBytes?: number;
    readonly isCommitBoundaryCheck?: boolean;
  } = {},
): GuidedTransferDivergenceReport {
  const checkedAt = options.nowIso ?? new Date().toISOString();
  const maxBytes = options.maxBytes ?? MAX_SCHEDULE_BACKUP_SIZE_BYTES;
  const liveRead = legacyReader.readRawLegacy();

  if (!liveRead.ok) {
    return {
      status: "source-unavailable",
      checkedAt,
      receipt,
      currentRawJson: null,
      currentByteLength: null,
      currentFingerprint: null,
      currentSummary: null,
      validationErrors: [liveRead.error],
      message:
        "Não foi possível verificar a chave legada studycore:v1 neste momento. Os dados copiados no StudyCore 5.0 permanecem intactos e exportáveis.",
    };
  }

  if (liveRead.raw === null) {
    return {
      status: "diverged-removed",
      checkedAt,
      receipt,
      currentRawJson: null,
      currentByteLength: null,
      currentFingerprint: null,
      currentSummary: null,
      validationErrors: [],
      message:
        "A chave legada studycore:v1 foi removida ou limpa após a cópia única. Nenhuma recópia ou exclusão foi feita no StudyCore 5.0; exporte o backup completo 5.0 e/ou a cópia de linha de base se necessário.",
    };
  }

  const currentByteLength = measureUtf8ByteLength(liveRead.raw);
  const currentFingerprint = computeDeterministicTextFingerprint(liveRead.raw);

  if (liveRead.raw === receipt.sourceRawJson) {
    return {
      status: "in-sync",
      checkedAt,
      receipt,
      currentRawJson: liveRead.raw,
      currentByteLength,
      currentFingerprint,
      currentSummary: receipt.copiedSummary,
      validationErrors: [],
      message:
        "A chave legada studycore:v1 permanece idêntica byte a byte à versão copiada para o StudyCore 5.0.",
    };
  }

  const parsed = parseBackupPayload(liveRead.raw, validateLegacyEnvelope, maxBytes);
  const boundaryDetected =
    options.isCommitBoundaryCheck === true || receipt.commitBoundaryDriftDetected;

  if (!parsed.ok || parsed.kind !== "legacy-v1") {
    const errors = parsed.ok
      ? [
          "A chave studycore:v1 passou a conter um formato diferente do envelope legado v1 esperado.",
        ]
      : parsed.errors;
    return {
      status: "diverged-corrupted",
      checkedAt,
      receipt,
      currentRawJson: liveRead.raw,
      currentByteLength,
      currentFingerprint,
      currentSummary: null,
      validationErrors: errors,
      message:
        "A chave legada studycore:v1 foi alterada após a cópia e não passa na validação v1. O StudyCore 5.0 permanece preservado sem sobrescrita; exporte o backup completo 5.0 e o JSON bruto legado para conferência.",
    };
  }

  return {
    status: boundaryDetected ? "diverged-commit-boundary" : "diverged-modified",
    checkedAt,
    receipt,
    currentRawJson: liveRead.raw,
    currentByteLength,
    currentFingerprint,
    currentSummary: parsed.legacySummary,
    validationErrors: [],
    message: boundaryDetected
      ? "Divergência detectada no limite do commit: localStorage (studycore:v1) e IndexedDB não formam uma transação atômica única, e outra aba legada gravou alterações durante ou logo após a cópia. Nenhuma recópia silenciosa ou mesclagem automática foi executada; ambos os conjuntos foram preservados e podem ser exportados abaixo."
      : "A chave legada studycore:v1 foi modificada após a cópia única para o StudyCore 5.0. Nenhuma recópia silenciosa ou mesclagem automática foi executada; seus dados mais recentes no 5.0 e o legado original permanecem separados e exportáveis abaixo.",
  };
}

export function buildLegacyExportFilename(
  kind: "review-copy" | "current-legacy" | "copied-baseline" | "raw-legacy",
  dateStamp: string,
): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStamp)
    ? dateStamp
    : "sem-data";
  if (kind === "review-copy") {
    return `studycore-legado-v1-pre-copia-${safeDate}.json`;
  }
  if (kind === "current-legacy") {
    return `studycore-legado-v1-atual-${safeDate}.json`;
  }
  if (kind === "copied-baseline") {
    return `studycore-legado-v1-copiado-${safeDate}.json`;
  }
  return `studycore-legado-v1-bruto-${safeDate}.json`;
}
