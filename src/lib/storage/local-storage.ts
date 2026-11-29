import { validateStudyCoreEnvelope } from "@/lib/validation";
import type { StorageLoadResult, StorageSaveResult, StudyCoreEnvelope } from "@/types";
import { CURRENT_SCHEMA_VERSION, STUDYCORE_STORAGE_KEY } from "./constants";

export function createEmptyEnvelope(): StudyCoreEnvelope {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    subjects: [],
    assignments: [],
    assessments: [],
    studySessions: [],
    preferences: {
      theme: "system",
    },
  };
}

function resolveBrowserStorage(): Storage | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function loadEnvelopeFromStorage(
  storage?: Pick<Storage, "getItem">,
): StorageLoadResult {
  const targetStorage = storage ?? resolveBrowserStorage();
  if (!targetStorage) {
    return {
      ok: false,
      reason: "unavailable",
      rawPayload: null,
      errors: ["Armazenamento local indisponível neste navegador."],
    };
  }

  let rawPayload: string | null = null;
  try {
    rawPayload = targetStorage.getItem(STUDYCORE_STORAGE_KEY);
  } catch {
    return {
      ok: false,
      reason: "unavailable",
      rawPayload: null,
      errors: ["Não foi possível acessar o armazenamento local (SecurityError)."],
    };
  }

  if (rawPayload === null) {
    return {
      ok: true,
      envelope: createEmptyEnvelope(),
      isEmpty: true,
    };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawPayload);
  } catch {
    return {
      ok: false,
      reason: "corrupted",
      rawPayload,
      errors: ["Os dados salvos no armazenamento local contêm JSON inválido."],
    };
  }

  const validation = validateStudyCoreEnvelope(parsedJson);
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
    envelope: validation.envelope,
    isEmpty: false,
  };
}

function isQuotaExceededError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED"
  );
}

export function saveEnvelopeToStorage(
  envelope: StudyCoreEnvelope,
  storage?: Pick<Storage, "setItem">,
): StorageSaveResult {
  const targetStorage = storage ?? resolveBrowserStorage();
  if (!targetStorage) {
    return {
      ok: false,
      reason: "unavailable",
      error: "Armazenamento local indisponível neste navegador.",
    };
  }

  try {
    targetStorage.setItem(STUDYCORE_STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true };
  } catch (error) {
    if (isQuotaExceededError(error)) {
      return {
        ok: false,
        reason: "quota-exceeded",
        error:
          "Espaço do armazenamento local esgotado. Exporte um backup JSON para proteger seus dados.",
      };
    }

    return {
      ok: false,
      reason: "unavailable",
      error: "Não foi possível salvar os dados no armazenamento local.",
    };
  }
}
