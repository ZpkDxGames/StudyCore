import { z } from "zod";
import { isValidLocalDate, validateEnvelopeIntegrity } from "@/lib/domain";
import {
  CURRENT_SCHEMA_VERSION,
  type ImportValidationResult,
  type StudyCoreEnvelope,
} from "@/types";

export const HEX_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

export const localDateSchema = z
  .string()
  .refine(isValidLocalDate, { message: "Data inválida. Use o formato AAAA-MM-DD." });

export const hexColorSchema = z
  .string()
  .regex(HEX_COLOR_PATTERN, { message: "Cor inválida. Use formato hexadecimal #RRGGBB." });

const nonEmptyIdSchema = z
  .string()
  .trim()
  .min(1, { message: "ID obrigatório." })
  .max(128, { message: "ID excede o tamanho máximo permitido." });

export const subjectStatusSchema = z.enum(["active", "archived"]);
export const assignmentPrioritySchema = z.enum(["low", "medium", "high"]);
export const assignmentStatusSchema = z.enum(["pending", "completed"]);
export const themePreferenceSchema = z.enum(["light", "dark", "system"]);

export const subjectSchema = z
  .object({
    id: nonEmptyIdSchema,
    name: z
      .string()
      .trim()
      .min(1, { message: "O nome da disciplina é obrigatório." })
      .max(100, { message: "O nome da disciplina deve ter no máximo 100 caracteres." }),
    color: hexColorSchema,
    teacher: z
      .string()
      .trim()
      .max(100, { message: "O nome do professor deve ter no máximo 100 caracteres." })
      .optional(),
    term: z
      .string()
      .trim()
      .max(40, { message: "O período deve ter no máximo 40 caracteres." })
      .optional(),
    status: subjectStatusSchema,
  })
  .strict();

export const assignmentSchema = z
  .object({
    id: nonEmptyIdSchema,
    subjectId: nonEmptyIdSchema,
    title: z
      .string()
      .trim()
      .min(1, { message: "O título da atividade é obrigatório." })
      .max(140, { message: "O título da atividade deve ter no máximo 140 caracteres." }),
    dueDate: localDateSchema,
    priority: assignmentPrioritySchema,
    status: assignmentStatusSchema,
    description: z
      .string()
      .trim()
      .max(1000, { message: "A descrição deve ter no máximo 1000 caracteres." })
      .optional(),
  })
  .strict();

export const assessmentSchema = z
  .object({
    id: nonEmptyIdSchema,
    subjectId: nonEmptyIdSchema,
    title: z
      .string()
      .trim()
      .min(1, { message: "O título da avaliação é obrigatório." })
      .max(140, { message: "O título da avaliação deve ter no máximo 140 caracteres." }),
    date: localDateSchema,
    grade: z
      .number({ message: "A nota deve ser numérica ou vazia." })
      .finite({ message: "A nota deve ser um número finito." })
      .min(0, { message: "A nota deve ser no mínimo 0." })
      .max(10, { message: "A nota deve ser no máximo 10." })
      .nullable(),
    weight: z
      .number({ message: "O peso deve ser numérico." })
      .finite({ message: "O peso deve ser um número finito." })
      .positive({ message: "O peso deve ser maior que zero." }),
  })
  .strict();

export const studySessionSchema = z
  .object({
    id: nonEmptyIdSchema,
    subjectId: nonEmptyIdSchema,
    date: localDateSchema,
    durationMinutes: z
      .number({ message: "A duração deve ser numérica." })
      .int({ message: "A duração deve ser um número inteiro de minutos." })
      .min(1, { message: "A duração deve ser de pelo menos 1 minuto." })
      .max(1440, { message: "A duração não pode ultrapassar 1440 minutos." }),
    notes: z
      .string()
      .trim()
      .max(500, { message: "As anotações devem ter no máximo 500 caracteres." })
      .optional(),
  })
  .strict();

export const preferencesSchema = z
  .object({
    theme: themePreferenceSchema,
  })
  .strict();

export const studyCoreEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(CURRENT_SCHEMA_VERSION),
    subjects: z.array(subjectSchema),
    assignments: z.array(assignmentSchema),
    assessments: z.array(assessmentSchema),
    studySessions: z.array(studySessionSchema),
    preferences: preferencesSchema,
  })
  .strict();

export const createSubjectInputSchema = subjectSchema.omit({ id: true, status: true });
export const createAssignmentInputSchema = assignmentSchema
  .omit({ id: true, status: true })
  .extend({ status: assignmentStatusSchema.optional() });
export const createAssessmentInputSchema = assessmentSchema.omit({ id: true });
export const createStudySessionInputSchema = studySessionSchema.omit({ id: true });

export function validateStudyCoreEnvelope(input: unknown): ImportValidationResult {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return {
      ok: false,
      errors: ["O arquivo não contém um objeto JSON válido do StudyCore."],
    };
  }

  if ("schemaVersion" in input && input.schemaVersion !== CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [
        `Versão de formato não suportada (${String(input.schemaVersion)}). Esperada versão ${CURRENT_SCHEMA_VERSION}.`,
      ],
    };
  }

  const parsed = studyCoreEnvelopeSchema.safeParse(input);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => {
      const pathText = issue.path.length > 0 ? `${issue.path.join(".")}: ` : "";
      return `${pathText}${issue.message}`;
    });
    return {
      ok: false,
      errors,
    };
  }

  const envelope: StudyCoreEnvelope = parsed.data;
  const integrityErrors = validateEnvelopeIntegrity(envelope);
  if (integrityErrors.length > 0) {
    return {
      ok: false,
      errors: integrityErrors,
    };
  }

  return {
    ok: true,
    envelope,
    summary: {
      subjectsCount: envelope.subjects.length,
      assignmentsCount: envelope.assignments.length,
      assessmentsCount: envelope.assessments.length,
      studySessionsCount: envelope.studySessions.length,
    },
  };
}
