import { isValidLocalDate } from "@/lib/domain/dates";
import type { IsoWeekday, ScheduleTone } from "../types";
import {
  CURRENT_RECOVERY_JOURNAL_VERSION,
  CURRENT_SCHEDULE_SCHEMA_VERSION,
  STUDYCORE_SCHEDULE_TIME_FORMAT,
  STUDYCORE_SCHEDULE_TIMEZONE,
  type PersistedAllDayScheduleItem,
  type PersistedScheduleItem,
  type PersistedTimedScheduleItem,
  type RestoreRecoveryJournalV1,
  type ScheduleValidationResult,
  type StudyCoreScheduleEnvelopeV1,
} from "./types";

const ISO_TIMESTAMP_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

const ALLOWED_ENVELOPE_KEYS = new Set([
  "schemaVersion",
  "timezone",
  "timeFormat",
  "updatedAt",
  "items",
]);

const ALLOWED_TIMED_ITEM_KEYS = new Set([
  "id",
  "subjectId",
  "title",
  "subjectLabel",
  "kind",
  "tone",
  "allDay",
  "date",
  "recurrence",
  "startMinutes",
  "endMinutes",
  "location",
  "movable",
]);

const ALLOWED_ALL_DAY_ITEM_KEYS = new Set([
  "id",
  "subjectId",
  "title",
  "subjectLabel",
  "kind",
  "tone",
  "allDay",
  "date",
  "recurrence",
  "movable",
]);

const ALLOWED_RECURRENCE_KEYS = new Set([
  "frequency",
  "weekday",
  "startDate",
  "endDate",
]);

const VALID_TONES = new Set<ScheduleTone>([
  "indigo",
  "sky",
  "sage",
  "violet",
  "neutral",
]);

const VALID_TIMED_KINDS = new Set(["class", "study", "assessment"]);

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_TIMESTAMP_PATTERN.test(value)) {
    return false;
  }
  const datePart = value.slice(0, 10);
  if (!isValidLocalDate(datePart)) {
    return false;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed);
}

function collectUnknownKeys(
  record: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  prefix: string,
  errors: string[],
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      errors.push(`${prefix}campo desconhecido não permitido: "${key}".`);
    }
  }
}

function validateNonEmptyTrimmedString(
  value: unknown,
  maxLength: number,
  fieldLabel: string,
  errors: string[],
): string | null {
  if (typeof value !== "string") {
    errors.push(`${fieldLabel}: deve ser texto.`);
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push(`${fieldLabel}: não pode ficar vazio.`);
    return null;
  }
  if (trimmed.length > maxLength) {
    errors.push(`${fieldLabel}: excede o limite de ${maxLength} caracteres.`);
    return null;
  }
  return trimmed;
}

function validateOptionalSubjectId(
  record: Record<string, unknown>,
  prefix: string,
  errors: string[],
): string | null | undefined {
  if (!("subjectId" in record) || record.subjectId === undefined) {
    return undefined;
  }
  if (record.subjectId === null) {
    return null;
  }
  const validated = validateNonEmptyTrimmedString(
    record.subjectId,
    128,
    `${prefix}subjectId`,
    errors,
  );
  return validated ?? undefined;
}

function validateScheduleItem(
  rawItem: unknown,
  index: number,
  errors: string[],
): PersistedScheduleItem | null {
  const prefix = `items[${index}].`;
  if (!isPlainObject(rawItem)) {
    errors.push(`items[${index}]: item de horário deve ser um objeto JSON válido.`);
    return null;
  }

  const initialErrorCount = errors.length;
  const id = validateNonEmptyTrimmedString(rawItem.id, 128, `${prefix}id`, errors);
  const title = validateNonEmptyTrimmedString(
    rawItem.title,
    140,
    `${prefix}title`,
    errors,
  );
  const subjectLabel = validateNonEmptyTrimmedString(
    rawItem.subjectLabel,
    100,
    `${prefix}subjectLabel`,
    errors,
  );
  const subjectId = validateOptionalSubjectId(rawItem, prefix, errors);

  if (
    typeof rawItem.tone !== "string" ||
    !VALID_TONES.has(rawItem.tone as ScheduleTone)
  ) {
    errors.push(`${prefix}tone: cor semântica inválida.`);
  }

  if (typeof rawItem.allDay !== "boolean") {
    errors.push(`${prefix}allDay: deve ser booleano.`);
    return null;
  }

  if (rawItem.allDay) {
    collectUnknownKeys(rawItem, ALLOWED_ALL_DAY_ITEM_KEYS, prefix, errors);

    if (rawItem.kind !== "deadline") {
      errors.push(`${prefix}kind: item de dia inteiro deve ter kind "deadline".`);
    }
    if (rawItem.movable !== false) {
      errors.push(`${prefix}movable: item de dia inteiro não pode ser movível.`);
    }
    if (rawItem.recurrence !== null) {
      errors.push(`${prefix}recurrence: item de dia inteiro deve ter recurrence null.`);
    }
    if (typeof rawItem.date !== "string" || !isValidLocalDate(rawItem.date)) {
      errors.push(
        `${prefix}date: data inválida (${String(rawItem.date)}). Use AAAA-MM-DD válida.`,
      );
    }

    if (errors.length > initialErrorCount || !id || !title || !subjectLabel) {
      return null;
    }

    const validated: PersistedAllDayScheduleItem = {
      id,
      ...(subjectId !== undefined ? { subjectId } : {}),
      title,
      subjectLabel,
      kind: "deadline",
      tone: rawItem.tone as ScheduleTone,
      allDay: true,
      date: rawItem.date as string,
      recurrence: null,
      movable: false,
    };
    return validated;
  }

  // Timed schedule item
  collectUnknownKeys(rawItem, ALLOWED_TIMED_ITEM_KEYS, prefix, errors);

  if (typeof rawItem.kind !== "string" || !VALID_TIMED_KINDS.has(rawItem.kind)) {
    errors.push(
      `${prefix}kind: tipo inválido para compromisso com horário (use class, study ou assessment).`,
    );
  }
  if (typeof rawItem.movable !== "boolean") {
    errors.push(`${prefix}movable: deve ser booleano.`);
  }

  // 24h minute bounds: integers, 0 <= startMinutes < endMinutes <= 1440
  const startMinutes = rawItem.startMinutes;
  const endMinutes = rawItem.endMinutes;
  const startValid =
    typeof startMinutes === "number" &&
    Number.isInteger(startMinutes) &&
    startMinutes >= 0 &&
    startMinutes < 1440;
  const endValid =
    typeof endMinutes === "number" &&
    Number.isInteger(endMinutes) &&
    endMinutes > 0 &&
    endMinutes <= 1440;

  if (!startValid) {
    errors.push(
      `${prefix}startMinutes: horário inicial inválido (${String(startMinutes)}). Use inteiro entre 0 e 1439.`,
    );
  }
  if (!endValid) {
    errors.push(
      `${prefix}endMinutes: horário final inválido (${String(endMinutes)}). Use inteiro entre 1 e 1440.`,
    );
  }
  if (startValid && endValid && (startMinutes as number) >= (endMinutes as number)) {
    errors.push(
      `${prefix}endMinutes: o horário final (${String(endMinutes)}) deve ser posterior ao inicial (${String(startMinutes)}).`,
    );
  }

  let location: string | undefined;
  if ("location" in rawItem && rawItem.location !== undefined) {
    if (typeof rawItem.location !== "string") {
      errors.push(`${prefix}location: deve ser texto quando informado.`);
    } else if (rawItem.location.trim().length > 100) {
      errors.push(`${prefix}location: excede o limite de 100 caracteres.`);
    } else if (rawItem.location.trim().length > 0) {
      location = rawItem.location.trim();
    }
  }

  // Strict XOR between single date and weekly recurrence
  let normalizedDate: string | null = null;
  let normalizedRecurrence: PersistedTimedScheduleItem["recurrence"] = null;

  if (rawItem.recurrence === null) {
    if (typeof rawItem.date !== "string" || !isValidLocalDate(rawItem.date)) {
      errors.push(
        `${prefix}date: compromisso único exige data válida AAAA-MM-DD (recebido: ${String(rawItem.date)}).`,
      );
    } else {
      normalizedDate = rawItem.date;
    }
  } else if (isPlainObject(rawItem.recurrence)) {
    if (rawItem.date !== null) {
      errors.push(
        `${prefix}date: compromisso recorrente deve definir date como null.`,
      );
    }
    collectUnknownKeys(
      rawItem.recurrence,
      ALLOWED_RECURRENCE_KEYS,
      `${prefix}recurrence.`,
      errors,
    );
    if (rawItem.recurrence.frequency !== "weekly") {
      errors.push(
        `${prefix}recurrence.frequency: apenas recorrência "weekly" é suportada nesta versão.`,
      );
    }
    const weekday = rawItem.recurrence.weekday;
    if (
      typeof weekday !== "number" ||
      !Number.isInteger(weekday) ||
      weekday < 1 ||
      weekday > 7
    ) {
      errors.push(
        `${prefix}recurrence.weekday: dia da semana inválido (${String(weekday)}). Use inteiro de 1 (segunda) a 7 (domingo).`,
      );
    }
    const startDate = rawItem.recurrence.startDate;
    const endDate = rawItem.recurrence.endDate;
    const startDateValid =
      typeof startDate === "string" && isValidLocalDate(startDate);
    const endDateValid = typeof endDate === "string" && isValidLocalDate(endDate);
    if (!startDateValid) {
      errors.push(
        `${prefix}recurrence.startDate: data inicial inválida (${String(startDate)}).`,
      );
    }
    if (!endDateValid) {
      errors.push(
        `${prefix}recurrence.endDate: data final inválida (${String(endDate)}).`,
      );
    }
    if (startDateValid && endDateValid && (startDate as string) > (endDate as string)) {
      errors.push(
        `${prefix}recurrence.endDate: data final (${String(endDate)}) não pode ser anterior à inicial (${String(startDate)}).`,
      );
    }

    if (
      rawItem.recurrence.frequency === "weekly" &&
      typeof weekday === "number" &&
      Number.isInteger(weekday) &&
      weekday >= 1 &&
      weekday <= 7 &&
      startDateValid &&
      endDateValid &&
      (startDate as string) <= (endDate as string)
    ) {
      normalizedRecurrence = {
        frequency: "weekly",
        weekday: weekday as IsoWeekday,
        startDate: startDate as string,
        endDate: endDate as string,
      };
    }
  } else {
    errors.push(
      `${prefix}recurrence: deve ser null ou um objeto de recorrência semanal válido.`,
    );
  }

  if (errors.length > initialErrorCount || !id || !title || !subjectLabel) {
    return null;
  }

  const validated: PersistedTimedScheduleItem = {
    id,
    ...(subjectId !== undefined ? { subjectId } : {}),
    title,
    subjectLabel,
    kind: rawItem.kind as PersistedTimedScheduleItem["kind"],
    tone: rawItem.tone as ScheduleTone,
    allDay: false,
    date: normalizedDate,
    recurrence: normalizedRecurrence,
    startMinutes: startMinutes as number,
    endMinutes: endMinutes as number,
    ...(location !== undefined ? { location } : {}),
    movable: rawItem.movable as boolean,
  };
  return validated;
}

export function validateScheduleEnvelope(input: unknown): ScheduleValidationResult {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      reason: "invalid-format",
      errors: ["O envelope da grade deve ser um objeto JSON válido."],
    };
  }

  if (
    "schemaVersion" in input &&
    input.schemaVersion !== CURRENT_SCHEDULE_SCHEMA_VERSION
  ) {
    return {
      ok: false,
      reason: "unsupported-version",
      foundVersion: input.schemaVersion,
      errors: [
        `Versão de armazenamento da grade não suportada (${String(input.schemaVersion)}). Esperada versão ${CURRENT_SCHEDULE_SCHEMA_VERSION}.`,
      ],
    };
  }

  const errors: string[] = [];
  collectUnknownKeys(input, ALLOWED_ENVELOPE_KEYS, "", errors);

  if (input.schemaVersion !== CURRENT_SCHEDULE_SCHEMA_VERSION) {
    errors.push(
      `schemaVersion: obrigatório e deve ser ${CURRENT_SCHEDULE_SCHEMA_VERSION}.`,
    );
  }
  if (input.timezone !== STUDYCORE_SCHEDULE_TIMEZONE) {
    errors.push(
      `timezone: esperado "${STUDYCORE_SCHEDULE_TIMEZONE}" (recebido: ${String(input.timezone)}).`,
    );
  }
  if (input.timeFormat !== STUDYCORE_SCHEDULE_TIME_FORMAT) {
    errors.push(
      `timeFormat: esperado "${STUDYCORE_SCHEDULE_TIME_FORMAT}" (recebido: ${String(input.timeFormat)}).`,
    );
  }
  if (!isValidIsoTimestamp(input.updatedAt)) {
    errors.push(
      `updatedAt: timestamp ISO-8601 inválido (${String(input.updatedAt)}).`,
    );
  }

  const validatedItems: PersistedScheduleItem[] = [];
  if (!Array.isArray(input.items)) {
    errors.push("items: deve ser uma lista de compromissos.");
  } else {
    const seenIds = new Set<string>();
    for (let i = 0; i < input.items.length; i += 1) {
      const item = validateScheduleItem(input.items[i], i, errors);
      if (item) {
        if (seenIds.has(item.id)) {
          errors.push(`ID duplicado encontrado na grade: "${item.id}".`);
        } else {
          seenIds.add(item.id);
          validatedItems.push(item);
        }
      }
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      reason: "invalid-format",
      errors,
    };
  }

  return {
    ok: true,
    envelope: {
      schemaVersion: CURRENT_SCHEDULE_SCHEMA_VERSION,
      timezone: STUDYCORE_SCHEDULE_TIMEZONE,
      timeFormat: STUDYCORE_SCHEDULE_TIME_FORMAT,
      updatedAt: input.updatedAt as string,
      items: validatedItems,
    },
  };
}

export function validateRecoveryJournal(
  input: unknown,
):
  | { readonly ok: true; readonly journal: RestoreRecoveryJournalV1 }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isPlainObject(input)) {
    return {
      ok: false,
      errors: ["Registro de recuperação pendente não é um objeto JSON válido."],
    };
  }

  const errors: string[] = [];
  if (input.journalVersion !== CURRENT_RECOVERY_JOURNAL_VERSION) {
    errors.push(
      `journalVersion inválido (${String(input.journalVersion)}).`,
    );
  }
  if (typeof input.planId !== "string" || input.planId.trim().length === 0) {
    errors.push("planId obrigatório no registro de recuperação.");
  }
  if (!isValidIsoTimestamp(input.startedAt)) {
    errors.push("startedAt inválido no registro de recuperação.");
  }
  if (input.phase !== "applying") {
    errors.push("phase inválida no registro de recuperação.");
  }
  if (
    input.previousLegacyRaw !== null &&
    typeof input.previousLegacyRaw !== "string"
  ) {
    errors.push("previousLegacyRaw deve ser string ou null.");
  }
  if (
    input.previousScheduleRaw !== null &&
    typeof input.previousScheduleRaw !== "string"
  ) {
    errors.push("previousScheduleRaw deve ser string ou null.");
  }
  if (typeof input.targetLegacyRaw !== "string") {
    errors.push("targetLegacyRaw deve ser string.");
  }
  if (typeof input.targetScheduleRaw !== "string") {
    errors.push("targetScheduleRaw deve ser string.");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    journal: {
      journalVersion: CURRENT_RECOVERY_JOURNAL_VERSION,
      planId: (input.planId as string).trim(),
      startedAt: input.startedAt as string,
      phase: "applying",
      previousLegacyRaw: input.previousLegacyRaw as string | null,
      previousScheduleRaw: input.previousScheduleRaw as string | null,
      targetLegacyRaw: input.targetLegacyRaw as string,
      targetScheduleRaw: input.targetScheduleRaw as string,
    },
  };
}
