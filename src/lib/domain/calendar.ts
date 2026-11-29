import type {
  CalendarAssessmentItem,
  CalendarAssignmentItem,
  CalendarDayCell,
  LocalDateString,
  StudyCoreEnvelope,
  Subject,
} from "@/types";
import { getMonthCalendarGrid, isAssignmentOverdue, parseLocalDateParts } from "./dates";

export const MONTH_NAMES_PT_BR = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export const CALENDAR_WEEKDAY_HEADERS_PT_BR = [
  "Seg",
  "Ter",
  "Qua",
  "Qui",
  "Sex",
  "Sáb",
  "Dom",
] as const;

export function shiftYearMonth(
  year: number,
  month: number,
  deltaMonths: number,
): { year: number; month: number } {
  const totalMonths = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonthIndex = ((totalMonths % 12) + 12) % 12;
  return {
    year: nextYear,
    month: nextMonthIndex + 1,
  };
}

export function formatMonthYearPtBR(year: number, month: number): string {
  const monthName = MONTH_NAMES_PT_BR[month - 1] ?? "";
  return `${monthName} de ${year}`;
}

export function buildCalendarMonthCells(
  year: number,
  month: number,
  envelope: StudyCoreEnvelope,
  today: LocalDateString,
): CalendarDayCell[] {
  const subjectById = new Map<string, Subject>();
  for (const subject of envelope.subjects) {
    subjectById.set(subject.id, subject);
  }

  const assignmentsByDate = new Map<LocalDateString, CalendarAssignmentItem[]>();
  for (const assignment of envelope.assignments) {
    const subject = subjectById.get(assignment.subjectId);
    const list = assignmentsByDate.get(assignment.dueDate) ?? [];
    list.push({
      id: assignment.id,
      title: assignment.title,
      dueDate: assignment.dueDate,
      priority: assignment.priority,
      status: assignment.status,
      isOverdue: isAssignmentOverdue(assignment, today),
      subjectId: assignment.subjectId,
      subjectName: subject?.name ?? "Disciplina removida",
      subjectColor: subject?.color ?? "#64748B",
      isSubjectArchived: subject?.status === "archived",
      description: assignment.description,
    });
    assignmentsByDate.set(assignment.dueDate, list);
  }

  const assessmentsByDate = new Map<LocalDateString, CalendarAssessmentItem[]>();
  for (const assessment of envelope.assessments) {
    const subject = subjectById.get(assessment.subjectId);
    const list = assessmentsByDate.get(assessment.date) ?? [];
    list.push({
      id: assessment.id,
      title: assessment.title,
      date: assessment.date,
      grade: assessment.grade,
      weight: assessment.weight,
      subjectId: assessment.subjectId,
      subjectName: subject?.name ?? "Disciplina removida",
      subjectColor: subject?.color ?? "#64748B",
      isSubjectArchived: subject?.status === "archived",
    });
    assessmentsByDate.set(assessment.date, list);
  }

  const grid = getMonthCalendarGrid(year, month);
  return grid.map((date) => {
    const parts = parseLocalDateParts(date);
    return {
      date,
      dayOfMonth: parts.day,
      isCurrentMonth: parts.year === year && parts.month === month,
      isToday: date === today,
      assignments: assignmentsByDate.get(date) ?? [],
      assessments: assessmentsByDate.get(date) ?? [],
    };
  });
}
