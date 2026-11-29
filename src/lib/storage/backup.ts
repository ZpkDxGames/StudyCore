import { validateStudyCoreEnvelope } from "@/lib/validation";
import type { ImportValidationResult, LocalDateString, StudyCoreEnvelope } from "@/types";
import { MAX_BACKUP_SIZE_BYTES } from "./constants";

export function exportEnvelopeToJson(envelope: StudyCoreEnvelope): string {
  return JSON.stringify(envelope, null, 2);
}

export function getBackupFilename(today: LocalDateString): string {
  return `studycore-backup-${today}.json`;
}

export function getCorruptedPayloadFilename(today: LocalDateString): string {
  return `studycore-corrompido-${today}.txt`;
}

export function parseAndValidateBackupJson(
  rawJson: string,
  maxBytes: number = MAX_BACKUP_SIZE_BYTES,
): ImportValidationResult {
  const byteLength = new TextEncoder().encode(rawJson).byteLength;
  if (byteLength === 0) {
    return {
      ok: false,
      errors: ["O arquivo de backup está vazio."],
    };
  }
  if (byteLength > maxBytes) {
    return {
      ok: false,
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
      errors: ["O arquivo selecionado não contém JSON sintaticamente válido."],
    };
  }

  return validateStudyCoreEnvelope(parsed);
}
