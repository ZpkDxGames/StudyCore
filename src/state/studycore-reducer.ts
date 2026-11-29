import {
  canDeleteSubject,
  canLinkNewRecordToSubject,
  createDemoEnvelope,
  readThemePreferenceFromRawStorage,
} from "@/lib/domain";
import { createEmptyEnvelope } from "@/lib/storage";
import {
  createAssessmentInputSchema,
  createAssignmentInputSchema,
  createStudySessionInputSchema,
  createSubjectInputSchema,
  validateStudyCoreEnvelope,
} from "@/lib/validation";
import type {
  Assessment,
  Assignment,
  CreateAssessmentInput,
  CreateAssignmentInput,
  CreateStudySessionInput,
  CreateSubjectInput,
  LocalDateString,
  StorageHealthStatus,
  StudyCoreEnvelope,
  StudySession,
  Subject,
  ThemePreference,
  UpdateAssessmentInput,
  UpdateAssignmentInput,
  UpdateStudySessionInput,
  UpdateSubjectInput,
} from "@/types";

export interface StudyCoreState {
  status: StorageHealthStatus;
  envelope: StudyCoreEnvelope;
  corruptedRawPayload: string | null;
  storageErrors: string[];
  lastActionError: string | null;
}

export type StudyCoreAction =
  | { type: "HYDRATE_SUCCESS"; envelope: StudyCoreEnvelope }
  | { type: "HYDRATE_CORRUPTED"; rawPayload: string | null; errors: string[] }
  | { type: "HYDRATE_UNAVAILABLE"; errors: string[] }
  | { type: "STORAGE_WRITE_ERROR"; error: string }
  | { type: "CLEAR_ACTION_ERROR" }
  | { type: "ADD_SUBJECT"; id: string; input: CreateSubjectInput }
  | { type: "UPDATE_SUBJECT"; id: string; input: UpdateSubjectInput }
  | { type: "ARCHIVE_SUBJECT"; id: string }
  | { type: "RESTORE_SUBJECT"; id: string }
  | { type: "DELETE_SUBJECT"; id: string }
  | { type: "ADD_ASSIGNMENT"; id: string; input: CreateAssignmentInput }
  | { type: "UPDATE_ASSIGNMENT"; id: string; input: UpdateAssignmentInput }
  | { type: "TOGGLE_ASSIGNMENT_STATUS"; id: string }
  | { type: "SET_ASSIGNMENT_STATUS"; id: string; status: Assignment["status"] }
  | { type: "DELETE_ASSIGNMENT"; id: string }
  | { type: "ADD_ASSESSMENT"; id: string; input: CreateAssessmentInput }
  | { type: "UPDATE_ASSESSMENT"; id: string; input: UpdateAssessmentInput }
  | { type: "DELETE_ASSESSMENT"; id: string }
  | { type: "ADD_STUDY_SESSION"; id: string; input: CreateStudySessionInput }
  | { type: "UPDATE_STUDY_SESSION"; id: string; input: UpdateStudySessionInput }
  | { type: "DELETE_STUDY_SESSION"; id: string }
  | { type: "SET_THEME"; theme: ThemePreference }
  | { type: "IMPORT_ENVELOPE"; payload: unknown }
  | { type: "LOAD_DEMO_DATA"; referenceDate: LocalDateString }
  | { type: "RESET_ALL_DATA" };

export function createInitialStudyCoreState(): StudyCoreState {
  return {
    status: "loading",
    envelope: createEmptyEnvelope(),
    corruptedRawPayload: null,
    storageErrors: [],
    lastActionError: null,
  };
}

function withActionError(state: StudyCoreState, message: string): StudyCoreState {
  return {
    ...state,
    lastActionError: message,
  };
}

const CORRUPTED_BLOCKED_ACTIONS: ReadonlySet<StudyCoreAction["type"]> = new Set([
  "ADD_SUBJECT",
  "UPDATE_SUBJECT",
  "ARCHIVE_SUBJECT",
  "RESTORE_SUBJECT",
  "DELETE_SUBJECT",
  "ADD_ASSIGNMENT",
  "UPDATE_ASSIGNMENT",
  "TOGGLE_ASSIGNMENT_STATUS",
  "SET_ASSIGNMENT_STATUS",
  "DELETE_ASSIGNMENT",
  "ADD_ASSESSMENT",
  "UPDATE_ASSESSMENT",
  "DELETE_ASSESSMENT",
  "ADD_STUDY_SESSION",
  "UPDATE_STUDY_SESSION",
  "DELETE_STUDY_SESSION",
]);

const CORRUPTED_MUTATION_ERROR =
  "O armazenamento local contém dados corrompidos pendentes de recuperação. Acesse Configurações para baixar o conteúdo bruto, importar um backup válido ou limpar os dados antes de fazer alterações.";

export function studyCoreReducer(
  state: StudyCoreState,
  action: StudyCoreAction,
): StudyCoreState {
  if (state.status === "corrupted" && CORRUPTED_BLOCKED_ACTIONS.has(action.type)) {
    return withActionError(state, CORRUPTED_MUTATION_ERROR);
  }

  switch (action.type) {
    case "HYDRATE_SUCCESS":
      return {
        status: "ready",
        envelope: action.envelope,
        corruptedRawPayload: null,
        storageErrors: [],
        lastActionError: null,
      };

    case "HYDRATE_CORRUPTED": {
      const baseEnvelope = createEmptyEnvelope();
      const preservedTheme = readThemePreferenceFromRawStorage(action.rawPayload);
      return {
        status: "corrupted",
        envelope: {
          ...baseEnvelope,
          preferences: {
            theme: preservedTheme,
          },
        },
        corruptedRawPayload: action.rawPayload,
        storageErrors: action.errors,
        lastActionError: null,
      };
    }

    case "HYDRATE_UNAVAILABLE":
      return {
        status: "storage-unavailable",
        envelope: createEmptyEnvelope(),
        corruptedRawPayload: null,
        storageErrors: action.errors,
        lastActionError: null,
      };

    case "STORAGE_WRITE_ERROR":
      return {
        ...state,
        status: "write-error",
        storageErrors: [action.error],
      };

    case "CLEAR_ACTION_ERROR":
      return {
        ...state,
        lastActionError: null,
      };

    case "ADD_SUBJECT": {
      const parsed = createSubjectInputSchema.safeParse(action.input);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos para a disciplina.",
        );
      }
      if (state.envelope.subjects.some((subject) => subject.id === action.id)) {
        return withActionError(state, "Já existe uma disciplina com este identificador.");
      }

      const newSubject: Subject = {
        id: action.id,
        name: parsed.data.name,
        color: parsed.data.color,
        teacher: parsed.data.teacher || undefined,
        term: parsed.data.term || undefined,
        status: "active",
      };

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          subjects: [...state.envelope.subjects, newSubject],
        },
      };
    }

    case "UPDATE_SUBJECT": {
      const target = state.envelope.subjects.find((subject) => subject.id === action.id);
      if (!target) {
        return withActionError(state, "Disciplina não encontrada.");
      }
      const merged = {
        name: action.input.name ?? target.name,
        color: action.input.color ?? target.color,
        teacher: action.input.teacher !== undefined ? action.input.teacher : target.teacher,
        term: action.input.term !== undefined ? action.input.term : target.term,
      };
      const parsed = createSubjectInputSchema.safeParse(merged);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos ao atualizar disciplina.",
        );
      }

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          subjects: state.envelope.subjects.map((subject) =>
            subject.id === action.id
              ? {
                  ...subject,
                  name: parsed.data.name,
                  color: parsed.data.color,
                  teacher: parsed.data.teacher || undefined,
                  term: parsed.data.term || undefined,
                  status: action.input.status ?? subject.status,
                }
              : subject,
          ),
        },
      };
    }

    case "ARCHIVE_SUBJECT": {
      const exists = state.envelope.subjects.some((subject) => subject.id === action.id);
      if (!exists) {
        return withActionError(state, "Disciplina não encontrada.");
      }
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          subjects: state.envelope.subjects.map((subject) =>
            subject.id === action.id ? { ...subject, status: "archived" } : subject,
          ),
        },
      };
    }

    case "RESTORE_SUBJECT": {
      const exists = state.envelope.subjects.some((subject) => subject.id === action.id);
      if (!exists) {
        return withActionError(state, "Disciplina não encontrada.");
      }
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          subjects: state.envelope.subjects.map((subject) =>
            subject.id === action.id ? { ...subject, status: "active" } : subject,
          ),
        },
      };
    }

    case "DELETE_SUBJECT": {
      const exists = state.envelope.subjects.some((subject) => subject.id === action.id);
      if (!exists) {
        return withActionError(state, "Disciplina não encontrada.");
      }
      const check = canDeleteSubject(action.id, state.envelope);
      if (!check.allowed) {
        return withActionError(
          state,
          check.message ?? "Disciplina possui registros associados e não pode ser excluída.",
        );
      }

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          subjects: state.envelope.subjects.filter((subject) => subject.id !== action.id),
        },
      };
    }

    case "ADD_ASSIGNMENT": {
      const parsed = createAssignmentInputSchema.safeParse(action.input);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos para a atividade.",
        );
      }
      const subject = state.envelope.subjects.find(
        (item) => item.id === parsed.data.subjectId,
      );
      if (!subject || !canLinkNewRecordToSubject(subject)) {
        return withActionError(
          state,
          "Selecione uma disciplina ativa existente para vincular a atividade.",
        );
      }
      if (state.envelope.assignments.some((item) => item.id === action.id)) {
        return withActionError(state, "Já existe uma atividade com este identificador.");
      }

      const newAssignment: Assignment = {
        id: action.id,
        subjectId: parsed.data.subjectId,
        title: parsed.data.title,
        dueDate: parsed.data.dueDate,
        priority: parsed.data.priority,
        status: parsed.data.status ?? "pending",
        description: parsed.data.description || undefined,
      };

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assignments: [...state.envelope.assignments, newAssignment],
        },
      };
    }

    case "UPDATE_ASSIGNMENT": {
      const target = state.envelope.assignments.find((item) => item.id === action.id);
      if (!target) {
        return withActionError(state, "Atividade não encontrada.");
      }
      const nextSubjectId = action.input.subjectId ?? target.subjectId;
      const targetSubject = state.envelope.subjects.find(
        (subject) => subject.id === nextSubjectId,
      );
      if (
        !targetSubject ||
        (nextSubjectId !== target.subjectId && !canLinkNewRecordToSubject(targetSubject))
      ) {
        return withActionError(state, "Disciplina de destino inválida ou arquivada.");
      }

      const merged = {
        subjectId: nextSubjectId,
        title: action.input.title ?? target.title,
        dueDate: action.input.dueDate ?? target.dueDate,
        priority: action.input.priority ?? target.priority,
        status: action.input.status ?? target.status,
        description:
          action.input.description !== undefined
            ? action.input.description
            : target.description,
      };
      const parsed = createAssignmentInputSchema.safeParse(merged);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos ao atualizar atividade.",
        );
      }

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assignments: state.envelope.assignments.map((item) =>
            item.id === action.id
              ? {
                  ...item,
                  subjectId: parsed.data.subjectId,
                  title: parsed.data.title,
                  dueDate: parsed.data.dueDate,
                  priority: parsed.data.priority,
                  status: parsed.data.status ?? item.status,
                  description: parsed.data.description || undefined,
                }
              : item,
          ),
        },
      };
    }

    case "TOGGLE_ASSIGNMENT_STATUS":
    case "SET_ASSIGNMENT_STATUS": {
      const target = state.envelope.assignments.find((item) => item.id === action.id);
      if (!target) {
        return withActionError(state, "Atividade não encontrada.");
      }
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assignments: state.envelope.assignments.map((item) =>
            item.id === action.id
              ? {
                  ...item,
                  status: action.type === "SET_ASSIGNMENT_STATUS" ? action.status
                    : item.status === "pending" ? "completed" : "pending",
                }
              : item,
          ),
        },
      };
    }

    case "DELETE_ASSIGNMENT":
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assignments: state.envelope.assignments.filter((item) => item.id !== action.id),
        },
      };

    case "ADD_ASSESSMENT": {
      const parsed = createAssessmentInputSchema.safeParse(action.input);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos para a avaliação.",
        );
      }
      const subject = state.envelope.subjects.find(
        (item) => item.id === parsed.data.subjectId,
      );
      if (!subject || !canLinkNewRecordToSubject(subject)) {
        return withActionError(
          state,
          "Selecione uma disciplina ativa existente para lançar a avaliação.",
        );
      }
      if (state.envelope.assessments.some((item) => item.id === action.id)) {
        return withActionError(state, "Já existe uma avaliação com este identificador.");
      }

      const newAssessment: Assessment = {
        id: action.id,
        ...parsed.data,
      };

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assessments: [...state.envelope.assessments, newAssessment],
        },
      };
    }

    case "UPDATE_ASSESSMENT": {
      const target = state.envelope.assessments.find((item) => item.id === action.id);
      if (!target) {
        return withActionError(state, "Avaliação não encontrada.");
      }
      const nextSubjectId = action.input.subjectId ?? target.subjectId;
      const targetSubject = state.envelope.subjects.find(
        (subject) => subject.id === nextSubjectId,
      );
      if (
        !targetSubject ||
        (nextSubjectId !== target.subjectId && !canLinkNewRecordToSubject(targetSubject))
      ) {
        return withActionError(state, "Disciplina de destino inválida ou arquivada.");
      }

      const merged = {
        subjectId: nextSubjectId,
        title: action.input.title ?? target.title,
        date: action.input.date ?? target.date,
        grade: action.input.grade !== undefined ? action.input.grade : target.grade,
        weight: action.input.weight ?? target.weight,
      };
      const parsed = createAssessmentInputSchema.safeParse(merged);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos ao atualizar avaliação.",
        );
      }

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assessments: state.envelope.assessments.map((item) =>
            item.id === action.id ? { ...item, ...parsed.data } : item,
          ),
        },
      };
    }

    case "DELETE_ASSESSMENT":
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          assessments: state.envelope.assessments.filter((item) => item.id !== action.id),
        },
      };

    case "ADD_STUDY_SESSION": {
      const parsed = createStudySessionInputSchema.safeParse(action.input);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos para a sessão de estudo.",
        );
      }
      const subject = state.envelope.subjects.find(
        (item) => item.id === parsed.data.subjectId,
      );
      if (!subject || !canLinkNewRecordToSubject(subject)) {
        return withActionError(
          state,
          "Selecione uma disciplina ativa existente para registrar a sessão.",
        );
      }
      if (state.envelope.studySessions.some((item) => item.id === action.id)) {
        return withActionError(state, "Já existe uma sessão com este identificador.");
      }

      const newSession: StudySession = {
        id: action.id,
        subjectId: parsed.data.subjectId,
        date: parsed.data.date,
        durationMinutes: parsed.data.durationMinutes,
        notes: parsed.data.notes || undefined,
      };

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          studySessions: [...state.envelope.studySessions, newSession],
        },
      };
    }

    case "UPDATE_STUDY_SESSION": {
      const target = state.envelope.studySessions.find((item) => item.id === action.id);
      if (!target) {
        return withActionError(state, "Sessão de estudo não encontrada.");
      }
      const nextSubjectId = action.input.subjectId ?? target.subjectId;
      const targetSubject = state.envelope.subjects.find(
        (subject) => subject.id === nextSubjectId,
      );
      if (
        !targetSubject ||
        (nextSubjectId !== target.subjectId && !canLinkNewRecordToSubject(targetSubject))
      ) {
        return withActionError(state, "Disciplina de destino inválida ou arquivada.");
      }

      const merged = {
        subjectId: nextSubjectId,
        date: action.input.date ?? target.date,
        durationMinutes: action.input.durationMinutes ?? target.durationMinutes,
        notes: action.input.notes !== undefined ? action.input.notes : target.notes,
      };
      const parsed = createStudySessionInputSchema.safeParse(merged);
      if (!parsed.success) {
        return withActionError(
          state,
          parsed.error.issues[0]?.message ?? "Dados inválidos ao atualizar sessão.",
        );
      }

      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          studySessions: state.envelope.studySessions.map((item) =>
            item.id === action.id
              ? {
                  ...item,
                  subjectId: parsed.data.subjectId,
                  date: parsed.data.date,
                  durationMinutes: parsed.data.durationMinutes,
                  notes: parsed.data.notes || undefined,
                }
              : item,
          ),
        },
      };
    }

    case "DELETE_STUDY_SESSION":
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          studySessions: state.envelope.studySessions.filter(
            (item) => item.id !== action.id,
          ),
        },
      };

    case "SET_THEME":
      return {
        ...state,
        lastActionError: null,
        envelope: {
          ...state.envelope,
          preferences: {
            ...state.envelope.preferences,
            theme: action.theme,
          },
        },
      };

    case "IMPORT_ENVELOPE": {
      const validation = validateStudyCoreEnvelope(action.payload);
      if (!validation.ok) {
        return withActionError(
          state,
          validation.errors[0] ?? "Arquivo de importação inválido.",
        );
      }
      return {
        status: state.status === "storage-unavailable" ? "storage-unavailable" : "ready",
        envelope: validation.envelope,
        corruptedRawPayload: null,
        storageErrors: state.status === "storage-unavailable" ? state.storageErrors : [],
        lastActionError: null,
      };
    }

    case "LOAD_DEMO_DATA":
      return {
        status: state.status === "storage-unavailable" ? "storage-unavailable" : "ready",
        envelope: {
          ...createDemoEnvelope(action.referenceDate),
          preferences: state.envelope.preferences,
        },
        corruptedRawPayload: null,
        storageErrors: state.status === "storage-unavailable" ? state.storageErrors : [],
        lastActionError: null,
      };

    case "RESET_ALL_DATA":
      return {
        status: state.status === "storage-unavailable" ? "storage-unavailable" : "ready",
        envelope: createEmptyEnvelope(),
        corruptedRawPayload: null,
        storageErrors: state.status === "storage-unavailable" ? state.storageErrors : [],
        lastActionError: null,
      };
  }
}
