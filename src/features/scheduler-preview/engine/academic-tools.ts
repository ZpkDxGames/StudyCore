import {
  calculateSubjectAverage,
  formatGradePtBR,
  getSubjectDependencyCounts,
  getWeekBounds,
  isAssignmentOverdue,
  isDateWithinRange,
} from "@/lib/domain";
import {
  createStudySessionInputSchema,
  createSubjectInputSchema,
} from "@/lib/validation";
import type {
  Assessment,
  Assignment,
  CreateStudySessionInput,
  CreateSubjectInput,
  LocalDateString,
  StudySession,
  Subject,
} from "@/types";
import type { CivilDate, TimedScheduleItem } from "../types";
import {
  FICTIONAL_SUBJECT_BD_ID,
  FICTIONAL_SUBJECT_CALC_ID,
  FICTIONAL_SUBJECT_ED_ID,
  FICTIONAL_SUBJECT_MD_ID,
} from "./daily-work";
import { FIXTURE_TODAY, WEDNESDAY_LAB_ITEM_ID, WEDNESDAY_STUDY_BLOCK_ITEM_ID } from "./fixture";

export type SubjectFilterMode = "active" | "archived" | "all";
export type StudyPeriodFilterMode = "selected_week" | "all_time";

export const FICTIONAL_SESSION_MON_CALC_ID = "sess-mon-calc";
export const FICTIONAL_SESSION_TUE_ED_ID = "sess-tue-ed";
export const FICTIONAL_SESSION_WED_BD_ID = "sess-wed-bd";
export const FICTIONAL_SESSION_THU_CALC_ID = "sess-thu-calc";
export const FICTIONAL_SESSION_PREV_MD_ID = "sess-prev-md";

export const GRADED_SAMPLE_CALC_P1_ID = "asmt-sample-calc-p1";
export const GRADED_SAMPLE_CALC_P2_ID = "asmt-sample-calc-p2";
export const GRADED_SAMPLE_BD_ZERO_ID = "asmt-sample-bd-zero";

const BASE_SCHEDULE_SUBJECT_LINK: Readonly<Record<string, string>> = {
  "class-calculo-mon": FICTIONAL_SUBJECT_CALC_ID,
  "study-revisao-mon": FICTIONAL_SUBJECT_CALC_ID,
  "class-ed-tue": FICTIONAL_SUBJECT_ED_ID,
  "class-calculo-wed": FICTIONAL_SUBJECT_CALC_ID,
  [WEDNESDAY_STUDY_BLOCK_ITEM_ID]: FICTIONAL_SUBJECT_CALC_ID,
  [WEDNESDAY_LAB_ITEM_ID]: FICTIONAL_SUBJECT_BD_ID,
  "class-mat-discreta-thu": FICTIONAL_SUBJECT_MD_ID,
  "study-exercicios-thu": FICTIONAL_SUBJECT_ED_ID,
};

const BASE_SCHEDULE_TITLE_MIRROR_IDS: ReadonlySet<string> = new Set([
  "class-calculo-mon",
  "class-ed-tue",
  "class-calculo-wed",
  "class-mat-discreta-thu",
]);

/**
 * Links base timetable classes and planned study blocks to their shared fictional Subject.id
 * so renaming a subject propagates consistently across Planejar, Atividades, Avaliações,
 * Estudos, and Desempenho, and deleting a referenced subject accounts for schedule records.
 */
export function attachSubjectLinksToBaseSchedule(
  items: readonly TimedScheduleItem[],
): readonly TimedScheduleItem[] {
  return items.map((item) => {
    const subjectId = BASE_SCHEDULE_SUBJECT_LINK[item.id];
    if (!subjectId) {
      return item;
    }
    return {
      ...item,
      subjectId,
      titleMirrorsSubject: BASE_SCHEDULE_TITLE_MIRROR_IDS.has(item.id),
    };
  });
}

/**
 * Deterministic fictional actual study logs (strictly separate from planned study blocks
 * in the timetable). Includes 4 sessions inside the anchor week 2026-12-07..2026-12-13
 * (totaling 270 min) and 1 session in the prior week (2026-12-04, 50 min) to exercise
 * Mon–Sun week boundaries cleanly.
 */
export function createFictionalStudySessions(): readonly StudySession[] {
  return [
    {
      id: FICTIONAL_SESSION_MON_CALC_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      date: "2026-12-07",
      durationMinutes: 75,
      notes: "Resolução de exercícios de séries de potência.",
    },
    {
      id: FICTIONAL_SESSION_TUE_ED_ID,
      subjectId: FICTIONAL_SUBJECT_ED_ID,
      date: "2026-12-08",
      durationMinutes: 90,
      notes: "Implementação de rotações e balanceamento em árvore AVL.",
    },
    {
      id: FICTIONAL_SESSION_WED_BD_ID,
      subjectId: FICTIONAL_SUBJECT_BD_ID,
      date: "2026-12-09",
      durationMinutes: 60,
      notes: "Consultas SQL com junções e análise de índices.",
    },
    {
      id: FICTIONAL_SESSION_THU_CALC_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      date: "2026-12-10",
      durationMinutes: 45,
      notes: "Simulado cronometrado para a prova de sexta-feira.",
    },
    {
      id: FICTIONAL_SESSION_PREV_MD_ID,
      subjectId: FICTIONAL_SUBJECT_MD_ID,
      date: "2026-12-04",
      durationMinutes: 50,
      notes: "Revisão da semana anterior sobre grafos eulerianos.",
    },
  ];
}

/**
 * Explicit opt-in past graded fictional assessments (all dated in Nov 2026, outside the
 * 7-day reminder window anchored at 2026-12-09) to verify exact mixed-weight averages
 * and real grade zero vs ungraded null in Desempenho without altering default reminders:
 * - Cálculo II: (6.0 * 1 + 9.0 * 2) / (1 + 2) = 8.00 (Dec 11 null assessment excluded)
 * - Estruturas de Dados (existing): 8.5 * 2 / 2 = 8.50
 * - Banco de Dados: 0.0 * 2 / 2 = 0.00 (real zero grade included)
 * - Matemática Discreta: null (ungraded, excluded from overall average)
 * - Overall average (active subjects with grades): (8.00 + 8.50 + 0.00) / 3 = 5.50
 */
export function createOptedInGradedPerformanceSample(): readonly Assessment[] {
  return [
    {
      id: GRADED_SAMPLE_CALC_P1_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Prova 1 — Séries",
      date: "2026-11-10",
      grade: 6,
      weight: 1,
    },
    {
      id: GRADED_SAMPLE_CALC_P2_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Prova 2 — Integrais",
      date: "2026-11-24",
      grade: 9,
      weight: 2,
    },
    {
      id: GRADED_SAMPLE_BD_ZERO_ID,
      subjectId: FICTIONAL_SUBJECT_BD_ID,
      title: "Entrega P1 — Modelagem",
      date: "2026-11-20",
      grade: 0,
      weight: 2,
    },
  ];
}

export interface PreviewSubjectDependencyCounts {
  readonly assignments: number;
  readonly assessments: number;
  readonly studySessions: number;
  readonly scheduleItems: number;
  readonly total: number;
}

export interface PreviewDeleteSubjectCheck {
  readonly allowed: boolean;
  readonly counts: PreviewSubjectDependencyCounts;
  readonly message: string | null;
}

export interface PreviewDependentCollections {
  readonly baseScheduleItems: readonly TimedScheduleItem[];
  readonly assignments: readonly Assignment[];
  readonly assessments: readonly Assessment[];
  readonly studySessions: readonly StudySession[];
}

/**
 * Checks whether a preview subject is completely unreferenced across both legacy domain
 * collections (via getSubjectDependencyCounts) and preview timetable records.
 */
export function canDeletePreviewSubject(
  subjectId: string,
  collections: PreviewDependentCollections,
): PreviewDeleteSubjectCheck {
  const domainCounts = getSubjectDependencyCounts(subjectId, {
    assignments: collections.assignments,
    assessments: collections.assessments,
    studySessions: collections.studySessions,
  });
  let scheduleItems = 0;
  for (const item of collections.baseScheduleItems) {
    if (typeof item.subjectId === "string" && item.subjectId === subjectId) {
      scheduleItems += 1;
    }
  }

  const counts: PreviewSubjectDependencyCounts = {
    assignments: domainCounts.assignments,
    assessments: domainCounts.assessments,
    studySessions: domainCounts.studySessions,
    scheduleItems,
    total: domainCounts.total + scheduleItems,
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
    message: `Não é possível excluir esta disciplina porque existem registros associados (${parts.join(", ")}). Arquive a disciplina para preservá-los no histórico.`,
  };
}

export interface PreviewSubjectSummary {
  readonly subject: Subject;
  readonly average: number | null;
  readonly formattedAverage: string;
  readonly gradedCount: number;
  readonly ungradedCount: number;
  readonly pendingAssignmentsCount: number;
  readonly overdueAssignmentsCount: number;
  readonly completedAssignmentsCount: number;
  readonly totalStudyMinutes: number;
  readonly deleteCheck: PreviewDeleteSubjectCheck;
}

export function calculatePreviewSubjectSummaries(
  subjects: readonly Subject[],
  collections: PreviewDependentCollections,
  today: LocalDateString = FIXTURE_TODAY,
): readonly PreviewSubjectSummary[] {
  return subjects.map((subject) => {
    const subjectAssessments = collections.assessments.filter(
      (item) => item.subjectId === subject.id,
    );
    const gradedCount = subjectAssessments.filter(
      (item) => item.grade !== null,
    ).length;
    const ungradedCount = subjectAssessments.length - gradedCount;
    const average = calculateSubjectAverage(subjectAssessments, subject.id);

    let pendingAssignmentsCount = 0;
    let overdueAssignmentsCount = 0;
    let completedAssignmentsCount = 0;
    for (const assignment of collections.assignments) {
      if (assignment.subjectId !== subject.id) {
        continue;
      }
      if (assignment.status === "completed") {
        completedAssignmentsCount += 1;
      } else {
        pendingAssignmentsCount += 1;
        if (isAssignmentOverdue(assignment, today)) {
          overdueAssignmentsCount += 1;
        }
      }
    }

    let totalStudyMinutes = 0;
    for (const session of collections.studySessions) {
      if (session.subjectId === subject.id) {
        totalStudyMinutes += session.durationMinutes;
      }
    }

    return {
      subject,
      average,
      formattedAverage: formatGradePtBR(average),
      gradedCount,
      ungradedCount,
      pendingAssignmentsCount,
      overdueAssignmentsCount,
      completedAssignmentsCount,
      totalStudyMinutes,
      deleteCheck: canDeletePreviewSubject(subject.id, collections),
    };
  });
}

export function filterPreviewSubjects(
  summaries: readonly PreviewSubjectSummary[],
  mode: SubjectFilterMode,
): readonly PreviewSubjectSummary[] {
  if (mode === "active") {
    return summaries.filter((item) => item.subject.status === "active");
  }
  if (mode === "archived") {
    return summaries.filter((item) => item.subject.status === "archived");
  }
  return summaries;
}

export function filterAndSortStudySessions(
  sessions: readonly StudySession[],
  filters: {
    readonly subjectId: string;
    readonly period: StudyPeriodFilterMode;
    readonly referenceDate: CivilDate;
  },
): readonly StudySession[] {
  const weekBounds = getWeekBounds(filters.referenceDate);
  return [...sessions]
    .filter((session) => {
      if (
        filters.subjectId !== "all" &&
        session.subjectId !== filters.subjectId
      ) {
        return false;
      }
      if (filters.period === "selected_week") {
        return isDateWithinRange(session.date, weekBounds.start, weekBounds.end);
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) {
        return b.date.localeCompare(a.date);
      }
      if (b.durationMinutes !== a.durationMinutes) {
        return b.durationMinutes - a.durationMinutes;
      }
      return a.id.localeCompare(b.id);
    });
}

export interface PreviewSubjectFormErrors {
  name?: string;
  color?: string;
  teacher?: string;
  term?: string;
}

export function validatePreviewSubjectInput(input: {
  readonly name: string;
  readonly color: string;
  readonly teacher?: string;
  readonly term?: string;
}):
  | { readonly ok: true; readonly data: CreateSubjectInput }
  | { readonly ok: false; readonly errors: PreviewSubjectFormErrors } {
  const parsed = createSubjectInputSchema.safeParse({
    name: input.name,
    color: input.color,
    teacher: input.teacher?.trim() || undefined,
    term: input.term?.trim() || undefined,
  });

  if (!parsed.success) {
    const errors: PreviewSubjectFormErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "name" && !errors.name) {
        errors.name = issue.message;
      } else if (field === "color" && !errors.color) {
        errors.color = issue.message;
      } else if (field === "teacher" && !errors.teacher) {
        errors.teacher = issue.message;
      } else if (field === "term" && !errors.term) {
        errors.term = issue.message;
      }
    }
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data };
}

export interface PreviewStudySessionFormErrors {
  subjectId?: string;
  date?: string;
  durationMinutes?: string;
  notes?: string;
}

export function validatePreviewStudySessionInput(
  input: {
    readonly subjectId: string;
    readonly date: string;
    readonly durationText: string;
    readonly notes?: string;
  },
  subjects: readonly Subject[],
  editingExistingSubjectId?: string | null,
):
  | { readonly ok: true; readonly data: CreateStudySessionInput }
  | { readonly ok: false; readonly errors: PreviewStudySessionFormErrors } {
  const trimmedDuration = input.durationText.trim();
  const durationNumber =
    /^\d+$/.test(trimmedDuration) ? Number(trimmedDuration) : Number.NaN;

  const parsed = createStudySessionInputSchema.safeParse({
    subjectId: input.subjectId,
    date: input.date,
    durationMinutes: durationNumber,
    notes: input.notes?.trim() || undefined,
  });

  const errors: PreviewStudySessionFormErrors = {};
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "subjectId" && !errors.subjectId) {
        errors.subjectId = "Selecione uma disciplina ativa.";
      } else if (field === "date" && !errors.date) {
        errors.date = issue.message;
      } else if (field === "durationMinutes" && !errors.durationMinutes) {
        errors.durationMinutes =
          trimmedDuration === ""
            ? "Informe a duração em minutos (número inteiro positivo)."
            : issue.message;
      } else if (field === "notes" && !errors.notes) {
        errors.notes = issue.message;
      }
    }
  }

  const targetSubject = subjects.find((s) => s.id === input.subjectId);
  if (!errors.subjectId) {
    if (!targetSubject) {
      errors.subjectId = "Selecione uma disciplina válida.";
    } else if (
      targetSubject.status === "archived" &&
      targetSubject.id !== editingExistingSubjectId
    ) {
      errors.subjectId =
        "Disciplinas arquivadas não aceitam novos registros de estudo.";
    }
  }

  if (Object.keys(errors).length > 0 || !parsed.success) {
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data };
}
