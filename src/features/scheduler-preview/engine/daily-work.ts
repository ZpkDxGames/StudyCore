import {
  addDaysToLocalDate,
  isAssignmentOverdue,
  isDateWithinRange,
  parseLocalDateParts,
  parsePositiveWeightInput,
} from "@/lib/domain";
import {
  createAssessmentInputSchema,
  createAssignmentInputSchema,
} from "@/lib/validation";
import type {
  Assessment,
  Assignment,
  AssignmentPriority,
  CreateAssessmentInput,
  CreateAssignmentInput,
  LocalDateString,
  Subject,
} from "@/types";
import type {
  AllDayScheduleItem,
  AssessmentReminder,
  AssessmentScheduleMeta,
  CivilDate,
  ScheduleItem,
  TimedScheduleItem,
} from "../types";
import { createFictionalWeekFixture, FIXTURE_TODAY } from "./fixture";

export const FICTIONAL_SUBJECT_CALC_ID = "subj-calc-2";
export const FICTIONAL_SUBJECT_ED_ID = "subj-ed";
export const FICTIONAL_SUBJECT_BD_ID = "subj-bd";
export const FICTIONAL_SUBJECT_MD_ID = "subj-md";

export const FICTIONAL_ASSIGNMENT_OVERDUE_ID = "asgn-lista-04-calc";
export const FICTIONAL_ASSIGNMENT_FRIDAY_ID = "asgn-lista-05-ed";
export const FICTIONAL_ASSIGNMENT_THU_ID = "asgn-roteiro-lab-bd";
export const FICTIONAL_ASSIGNMENT_DONE_ID = "asgn-resumo-grafos-md";

export const FICTIONAL_ASSESSMENT_FRIDAY_ID = "assessment-prova-calc-fri";
export const FICTIONAL_ASSESSMENT_NEXT_WEEK_ID = "assessment-defesa-lab-bd";
export const FICTIONAL_ASSESSMENT_PAST_ID = "assessment-p1-ed";

export const ASSESSMENT_REMINDER_WINDOW_DAYS = 7;

export type AssignmentStatusFilter = "all" | "pending" | "overdue" | "completed";

export interface DailyWorkFixtureBundle {
  readonly baseScheduleItems: readonly TimedScheduleItem[];
  readonly subjects: readonly Subject[];
  readonly assignments: readonly Assignment[];
  readonly assessments: readonly Assessment[];
  readonly assessmentScheduleMeta: Readonly<Record<string, AssessmentScheduleMeta>>;
}

const PRIORITY_RANK: Record<AssignmentPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

/**
 * Deterministic fictional Daily Work dataset for Semestre 2026.2 (anchored at 2026-12-09).
 * Reuses the exact recurring classes and movable study blocks from createFictionalWeekFixture(),
 * while lifting activities (Assignment) and dated assessments (Assessment) into single
 * authoritative records projected directly into the timetable and reminders.
 */
export function createFictionalDailyWorkFixture(): DailyWorkFixtureBundle {
  const baseScheduleItems: TimedScheduleItem[] = createFictionalWeekFixture().filter(
    (item): item is TimedScheduleItem =>
      !item.allDay && item.kind !== "assessment",
  );

  const subjects: Subject[] = [
    {
      id: FICTIONAL_SUBJECT_CALC_ID,
      name: "Cálculo II",
      color: "#3744E5",
      teacher: "Prof. Renato Lima",
      term: "2026.2",
      status: "active",
    },
    {
      id: FICTIONAL_SUBJECT_ED_ID,
      name: "Estruturas de Dados",
      color: "#0E74A6",
      teacher: "Profa. Marina Costa",
      term: "2026.2",
      status: "active",
    },
    {
      id: FICTIONAL_SUBJECT_BD_ID,
      name: "Banco de Dados",
      color: "#1E7A38",
      teacher: "Prof. Carlos Prado",
      term: "2026.2",
      status: "active",
    },
    {
      id: FICTIONAL_SUBJECT_MD_ID,
      name: "Matemática Discreta",
      color: "#6C32CF",
      teacher: "Profa. Helena Souza",
      term: "2026.2",
      status: "active",
    },
  ];

  const assignments: Assignment[] = [
    {
      id: FICTIONAL_ASSIGNMENT_OVERDUE_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Lista 04 — Séries e Integrais",
      dueDate: "2026-12-07",
      priority: "high",
      status: "pending",
      description: "Resolver exercícios 1 a 8 antes da prova de sexta-feira.",
    },
    {
      id: FICTIONAL_ASSIGNMENT_THU_ID,
      subjectId: FICTIONAL_SUBJECT_BD_ID,
      title: "Roteiro de normalização",
      dueDate: "2026-12-10",
      priority: "medium",
      status: "pending",
      description: "Entregar esquema em 3FN para o laboratório de Banco de Dados.",
    },
    {
      id: FICTIONAL_ASSIGNMENT_FRIDAY_ID,
      subjectId: FICTIONAL_SUBJECT_ED_ID,
      title: "Lista 05",
      dueDate: "2026-12-11",
      priority: "high",
      status: "pending",
      description: "Implementar travessia em árvore AVL e relatório de complexidade.",
    },
    {
      id: FICTIONAL_ASSIGNMENT_DONE_ID,
      subjectId: FICTIONAL_SUBJECT_MD_ID,
      title: "Resumo de grafos",
      dueDate: "2026-12-08",
      priority: "low",
      status: "completed",
      description: "Revisão concluída com exemplos de caminhos mínimos.",
    },
  ];

  const assessments: Assessment[] = [
    {
      id: FICTIONAL_ASSESSMENT_FRIDAY_ID,
      subjectId: FICTIONAL_SUBJECT_CALC_ID,
      title: "Prova de cálculo",
      date: "2026-12-11",
      grade: null,
      weight: 3,
    },
    {
      id: FICTIONAL_ASSESSMENT_NEXT_WEEK_ID,
      subjectId: FICTIONAL_SUBJECT_BD_ID,
      title: "Defesa prática — Lab 3",
      date: "2026-12-15",
      grade: null,
      weight: 2,
    },
    {
      id: FICTIONAL_ASSESSMENT_PAST_ID,
      subjectId: FICTIONAL_SUBJECT_ED_ID,
      title: "Prova 1 — Estruturas",
      date: "2026-11-18",
      grade: 8.5,
      weight: 2,
    },
  ];

  const assessmentScheduleMeta: Record<string, AssessmentScheduleMeta> = {
    [FICTIONAL_ASSESSMENT_FRIDAY_ID]: {
      startMinutes: 11 * 60, // 11:00
      endMinutes: 12 * 60 + 30, // 12:30
      location: "B204",
    },
    [FICTIONAL_ASSESSMENT_NEXT_WEEK_ID]: {
      startMinutes: 15 * 60, // 15:00
      endMinutes: 16 * 60 + 30, // 16:30
      location: "Lab 3",
    },
  };

  return {
    baseScheduleItems,
    subjects,
    assignments,
    assessments,
    assessmentScheduleMeta,
  };
}

/**
 * Projects the single authoritative state (base recurring classes + movable study blocks
 * + pending assignments + dated assessments) into ScheduleItem[] for WeekClockGrid and
 * WeekFocusView so creating, editing, completing, reopening, or deleting an activity or
 * assessment immediately updates the schedule day without duplicate or stale entries.
 */
export function buildEffectiveScheduleItems(
  baseScheduleItems: readonly TimedScheduleItem[],
  subjects: readonly Subject[],
  assignments: readonly Assignment[],
  assessments: readonly Assessment[],
  assessmentScheduleMeta: Readonly<Record<string, AssessmentScheduleMeta>>,
): readonly ScheduleItem[] {
  const subjectNameById = new Map<string, string>(
    subjects.map((subject) => [subject.id, subject.name]),
  );

  // Propagate authoritative subject renames directly to linked timetable classes and study blocks.
  const resolvedBaseScheduleItems: TimedScheduleItem[] = baseScheduleItems.map(
    (item) => {
      if (typeof item.subjectId !== "string" || item.subjectId.length === 0) {
        return item;
      }
      const linkedName = subjectNameById.get(item.subjectId);
      if (!linkedName) {
        return item;
      }
      return {
        ...item,
        subjectLabel: linkedName,
        title: item.titleMirrorsSubject ? linkedName : item.title,
      };
    },
  );

  // Only pending assignments appear as active deadlines in the schedule all-day lane.
  // Completing or deleting removes them cleanly; reopening or editing dueDate updates the day.
  const assignmentDeadlines: AllDayScheduleItem[] = assignments
    .filter((assignment) => assignment.status === "pending")
    .map((assignment) => ({
      id: `deadline-assignment-${assignment.id}`,
      title: assignment.title,
      subjectLabel: subjectNameById.get(assignment.subjectId) ?? "Disciplina",
      kind: "deadline",
      tone: "neutral",
      allDay: true,
      date: assignment.dueDate,
      recurrence: null,
      movable: false,
    }));

  const assessmentBlocks: ScheduleItem[] = assessments.map((assessment) => {
    const meta = assessmentScheduleMeta[assessment.id];
    const subjectLabel =
      subjectNameById.get(assessment.subjectId) ?? "Disciplina";
    if (meta) {
      return {
        id: assessment.id,
        title: assessment.title,
        subjectLabel,
        kind: "assessment",
        tone: "violet",
        allDay: false,
        date: assessment.date,
        recurrence: null,
        startMinutes: meta.startMinutes,
        endMinutes: meta.endMinutes,
        location: meta.location,
        movable: false,
      };
    }
    return {
      id: `allday-assessment-${assessment.id}`,
      title: assessment.title,
      subjectLabel,
      kind: "deadline",
      tone: "violet",
      allDay: true,
      date: assessment.date,
      recurrence: null,
      movable: false,
    };
  });

  return [
    ...resolvedBaseScheduleItems,
    ...assessmentBlocks,
    ...assignmentDeadlines,
  ];
}

function diffCivilDays(fromDate: LocalDateString, toDate: LocalDateString): number {
  const from = parseLocalDateParts(fromDate);
  const to = parseLocalDateParts(toDate);
  const utcFrom = Date.UTC(from.year, from.month - 1, from.day);
  const utcTo = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((utcTo - utcFrom) / 86_400_000);
}

/**
 * Computes deterministic in-app assessment reminders from dated Assessment records
 * within [anchorDate, anchorDate + windowDays] inclusive.
 */
export function computeAssessmentReminders(
  assessments: readonly Assessment[],
  subjects: readonly Subject[],
  assessmentScheduleMeta: Readonly<Record<string, AssessmentScheduleMeta>>,
  anchorDate: CivilDate = FIXTURE_TODAY,
  windowDays: number = ASSESSMENT_REMINDER_WINDOW_DAYS,
): readonly AssessmentReminder[] {
  const safeWindow = Math.max(0, Math.floor(windowDays));
  const endDate = addDaysToLocalDate(anchorDate, safeWindow);
  const subjectById = new Map<string, Subject>(
    subjects.map((subject) => [subject.id, subject]),
  );

  return assessments
    .filter((assessment) => isDateWithinRange(assessment.date, anchorDate, endDate))
    .map((assessment) => {
      const subject = subjectById.get(assessment.subjectId);
      return {
        assessment,
        subjectName: subject?.name ?? "Disciplina",
        subjectColor: subject?.color ?? "#6C32CF",
        daysUntil: diffCivilDays(anchorDate, assessment.date),
        scheduleMeta: assessmentScheduleMeta[assessment.id] ?? null,
      };
    })
    .sort((a, b) => {
      if (a.assessment.date !== b.assessment.date) {
        return a.assessment.date.localeCompare(b.assessment.date);
      }
      return a.assessment.title.localeCompare(b.assessment.title, "pt-BR");
    });
}

export function formatReminderTimingPtBR(daysUntil: number): string {
  if (daysUntil === 0) {
    return "Hoje";
  }
  if (daysUntil === 1) {
    return "Amanhã";
  }
  if (daysUntil > 1) {
    return `Em ${daysUntil} dias`;
  }
  return `Há ${Math.abs(daysUntil)} ${Math.abs(daysUntil) === 1 ? "dia" : "dias"}`;
}

export function filterAndSortAssignments(
  assignments: readonly Assignment[],
  filters: {
    readonly subjectId: string;
    readonly status: AssignmentStatusFilter;
  },
  today: LocalDateString = FIXTURE_TODAY,
): readonly Assignment[] {
  return [...assignments]
    .filter((item) => {
      if (filters.subjectId !== "all" && item.subjectId !== filters.subjectId) {
        return false;
      }
      const overdue = isAssignmentOverdue(item, today);
      if (filters.status === "pending") {
        return item.status === "pending";
      }
      if (filters.status === "overdue") {
        return overdue;
      }
      if (filters.status === "completed") {
        return item.status === "completed";
      }
      return true;
    })
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "pending" ? -1 : 1;
      }
      if (a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (rankDiff !== 0) {
        return rankDiff;
      }
      return a.title.localeCompare(b.title, "pt-BR");
    });
}

export interface DailyAssignmentFormErrors {
  subjectId?: string;
  title?: string;
  dueDate?: string;
  description?: string;
}

export function validateDailyAssignmentInput(input: {
  readonly subjectId: string;
  readonly title: string;
  readonly dueDate: string;
  readonly priority: AssignmentPriority;
  readonly status: Assignment["status"];
  readonly description?: string;
}):
  | { readonly ok: true; readonly data: CreateAssignmentInput }
  | { readonly ok: false; readonly errors: DailyAssignmentFormErrors } {
  const parsed = createAssignmentInputSchema.safeParse({
    subjectId: input.subjectId,
    title: input.title,
    dueDate: input.dueDate,
    priority: input.priority,
    status: input.status,
    description: input.description?.trim() || undefined,
  });

  if (!parsed.success) {
    const errors: DailyAssignmentFormErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "subjectId" && !errors.subjectId) {
        errors.subjectId = "Selecione uma disciplina.";
      } else if (field === "title" && !errors.title) {
        errors.title = issue.message;
      } else if (field === "dueDate" && !errors.dueDate) {
        errors.dueDate = issue.message;
      } else if (field === "description" && !errors.description) {
        errors.description = issue.message;
      }
    }
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data };
}

export interface DailyAssessmentFormErrors {
  subjectId?: string;
  title?: string;
  date?: string;
  weight?: string;
}

/**
 * Validates dated assessment input using existing Zod createAssessmentInputSchema
 * and parsePositiveWeightInput. Preserves existing grade (or null for new records)
 * because grade entry/averages are intentionally out of scope for Daily Work slice 05.
 */
export function validateDailyAssessmentInput(input: {
  readonly subjectId: string;
  readonly title: string;
  readonly date: string;
  readonly weightText: string;
  readonly preservedGrade: number | null;
}):
  | { readonly ok: true; readonly data: CreateAssessmentInput }
  | { readonly ok: false; readonly errors: DailyAssessmentFormErrors } {
  const weightResult = parsePositiveWeightInput(input.weightText);
  const errors: DailyAssessmentFormErrors = {};
  if (!weightResult.ok) {
    errors.weight = weightResult.error;
    return { ok: false, errors };
  }

  const parsed = createAssessmentInputSchema.safeParse({
    subjectId: input.subjectId,
    title: input.title,
    date: input.date,
    grade: input.preservedGrade,
    weight: weightResult.value,
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "subjectId" && !errors.subjectId) {
        errors.subjectId = "Selecione uma disciplina.";
      } else if (field === "title" && !errors.title) {
        errors.title = issue.message;
      } else if (field === "date" && !errors.date) {
        errors.date = issue.message;
      } else if (field === "weight" && !errors.weight) {
        errors.weight = issue.message;
      }
    }
    return { ok: false, errors };
  }

  return { ok: true, data: parsed.data };
}
