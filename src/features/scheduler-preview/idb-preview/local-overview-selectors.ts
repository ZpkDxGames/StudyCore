import {
  addDaysToLocalDate,
  buildCalendarMonthCells,
  calculateDashboardMetrics,
  calculatePerformanceGradeData,
  formatLocalDateParts,
  formatLocalDatePtBR,
  formatMonthYearPtBR,
  getDaysInMonth,
  getWeekBounds,
  getWeekdayMondayIndex,
  isAssignmentOverdue,
  isDateWithinRange,
  parseLocalDateParts,
  shiftYearMonth,
} from "@/lib/domain";
import type {
  Assignment,
  AssignmentPriority,
  CalendarDayCell,
  DashboardMetrics,
  LocalDateString,
  Subject,
} from "@/types";
import { createEmptyAcademicEnvelope } from "./controller";
import type { IdbWorkspaceSnapshotRecord } from "./types";

export interface LocalDashboardUpcomingRow {
  readonly assignment: Assignment;
  readonly subjectName: string;
  readonly subjectColor: string;
  readonly isOverdue: boolean;
  readonly priorityLabel: string;
}

export interface LocalDashboardModel {
  readonly metrics: DashboardMetrics;
  readonly gradedActiveSubjectsCount: number;
  readonly ungradedActiveSubjectsCount: number;
  readonly archivedGradedSubjectsCount: number;
  readonly hasZeroOverallAverage: boolean;
  readonly weekStart: LocalDateString;
  readonly weekEnd: LocalDateString;
  readonly weeklySessionsCount: number;
  readonly upcomingRows: readonly LocalDashboardUpcomingRow[];
  readonly totalSubjectsCount: number;
  readonly totalAssessmentsCount: number;
  readonly totalStudySessionsCount: number;
  readonly hasAnyRecords: boolean;
}

export interface LocalMonthlyCalendarModel {
  readonly year: number;
  readonly month: number;
  readonly monthLabel: string;
  readonly cells: readonly CalendarDayCell[];
  readonly weeks: readonly (readonly CalendarDayCell[])[];
  readonly selectedCell: CalendarDayCell | null;
  readonly monthAssignmentsCount: number;
  readonly monthAssessmentsCount: number;
  readonly monthTotalEventsCount: number;
  readonly hasAnyAcademicEvents: boolean;
}

const PRIORITY_LABEL_PT_BR: Readonly<Record<AssignmentPriority, string>> = {
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};

export function formatPriorityLabelPtBR(priority: AssignmentPriority): string {
  return PRIORITY_LABEL_PT_BR[priority];
}

/**
 * Pure selector deriving R01 Dashboard metrics exclusively from the committed
 * IndexedDB snapshot (never counting planned timetable blocks from schedule.items).
 */
export function selectLocalDashboardModel(
  record: IdbWorkspaceSnapshotRecord | null,
  today: LocalDateString,
  upcomingLimit = 5,
): LocalDashboardModel {
  const academic = record?.academic ?? createEmptyAcademicEnvelope();
  const metrics = calculateDashboardMetrics(academic, today, upcomingLimit);
  const gradeData = calculatePerformanceGradeData(
    academic.subjects,
    academic.assessments,
  );
  const weekBounds = getWeekBounds(today);

  const subjectById = new Map<string, Subject>(
    academic.subjects.map((subject) => [subject.id, subject]),
  );

  const weeklySessionsCount = academic.studySessions.filter(
    (session) =>
      Number.isInteger(session.durationMinutes) &&
      session.durationMinutes > 0 &&
      isDateWithinRange(session.date, weekBounds.start, weekBounds.end),
  ).length;

  const upcomingRows: LocalDashboardUpcomingRow[] =
    metrics.upcomingAssignments.map((assignment) => {
      const subject = subjectById.get(assignment.subjectId);
      return {
        assignment,
        subjectName: subject?.name ?? "Disciplina",
        subjectColor: subject?.color ?? "#64748B",
        isOverdue: isAssignmentOverdue(assignment, today),
        priorityLabel: formatPriorityLabelPtBR(assignment.priority),
      };
    });

  const hasAnyRecords =
    academic.subjects.length > 0 ||
    academic.assignments.length > 0 ||
    academic.assessments.length > 0 ||
    academic.studySessions.length > 0;

  return {
    metrics,
    gradedActiveSubjectsCount: gradeData.gradedActiveSubjects.length,
    ungradedActiveSubjectsCount: gradeData.ungradedActiveSubjects.length,
    archivedGradedSubjectsCount: gradeData.archivedSubjectsWithGrades.length,
    hasZeroOverallAverage: metrics.overallAverage === 0,
    weekStart: weekBounds.start,
    weekEnd: weekBounds.end,
    weeklySessionsCount,
    upcomingRows,
    totalSubjectsCount: academic.subjects.length,
    totalAssessmentsCount: academic.assessments.length,
    totalStudySessionsCount: academic.studySessions.length,
    hasAnyRecords,
  };
}

/**
 * Clamps a target day of month when shifting months or years (e.g. Jan 31 -> Feb 28/29,
 * Feb 29 leap year -> Feb 28 non-leap year).
 */
export function shiftLocalDateByMonthsClamped(
  date: LocalDateString,
  deltaMonths: number,
): LocalDateString {
  const { year, month, day } = parseLocalDateParts(date);
  const shifted = shiftYearMonth(year, month, deltaMonths);
  const maxDay = getDaysInMonth(shifted.year, shifted.month);
  return formatLocalDateParts({
    year: shifted.year,
    month: shifted.month,
    day: Math.min(day, maxDay),
  });
}

/**
 * Computes WAI-ARIA APG Date Picker Grid keyboard movement for a civil local date.
 * Returns the next LocalDateString when the key is handled, or null otherwise.
 */
export function computeCalendarKeyMove(
  currentDate: LocalDateString,
  key: string,
  shiftKey: boolean,
): LocalDateString | null {
  switch (key) {
    case "ArrowRight":
      return addDaysToLocalDate(currentDate, 1);
    case "ArrowLeft":
      return addDaysToLocalDate(currentDate, -1);
    case "ArrowDown":
      return addDaysToLocalDate(currentDate, 7);
    case "ArrowUp":
      return addDaysToLocalDate(currentDate, -7);
    case "Home": {
      const mondayOffset = getWeekdayMondayIndex(currentDate);
      return addDaysToLocalDate(currentDate, -mondayOffset);
    }
    case "End": {
      const mondayOffset = getWeekdayMondayIndex(currentDate);
      return addDaysToLocalDate(currentDate, 6 - mondayOffset);
    }
    case "PageDown":
      return shiftLocalDateByMonthsClamped(currentDate, shiftKey ? 12 : 1);
    case "PageUp":
      return shiftLocalDateByMonthsClamped(currentDate, shiftKey ? -12 : -1);
    default:
      return null;
  }
}

/**
 * Pure selector deriving the R05 Monthly Calendar grid and selected-day agenda
 * exclusively from the committed IndexedDB snapshot.
 */
export function selectMonthlyCalendarModel(
  record: IdbWorkspaceSnapshotRecord | null,
  year: number,
  month: number,
  today: LocalDateString,
  selectedDate: LocalDateString,
): LocalMonthlyCalendarModel {
  const academic = record?.academic ?? createEmptyAcademicEnvelope();
  const cells = buildCalendarMonthCells(year, month, academic, today);

  const weeks: CalendarDayCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  let monthAssignmentsCount = 0;
  let monthAssessmentsCount = 0;
  for (const cell of cells) {
    if (!cell.isCurrentMonth) {
      continue;
    }
    monthAssignmentsCount += cell.assignments.length;
    monthAssessmentsCount += cell.assessments.length;
  }

  const selectedCell =
    cells.find((cell) => cell.date === selectedDate) ??
    cells.find((cell) => cell.isCurrentMonth && cell.isToday) ??
    cells.find((cell) => cell.isCurrentMonth) ??
    null;

  const hasAnyAcademicEvents =
    academic.assignments.length > 0 || academic.assessments.length > 0;

  return {
    year,
    month,
    monthLabel: formatMonthYearPtBR(year, month),
    cells,
    weeks,
    selectedCell,
    monthAssignmentsCount,
    monthAssessmentsCount,
    monthTotalEventsCount: monthAssignmentsCount + monthAssessmentsCount,
    hasAnyAcademicEvents,
  };
}

export function formatCalendarDayAriaLabelPtBR(cell: CalendarDayCell): string {
  const visibleLead = cell.isToday
    ? `${cell.dayOfMonth} Hoje`
    : String(cell.dayOfMonth);
  const formattedDate = formatLocalDatePtBR(cell.date);
  const details: string[] = [formattedDate];
  if (!cell.isCurrentMonth) {
    details.push("fora do mês exibido");
  }
  const total = cell.assignments.length + cell.assessments.length;
  if (total === 0) {
    details.push("sem entregas ou avaliações");
  } else {
    if (cell.assignments.length > 0) {
      details.push(
        `${cell.assignments.length} ${cell.assignments.length === 1 ? "entrega" : "entregas"}`,
      );
    }
    if (cell.assessments.length > 0) {
      details.push(
        `${cell.assessments.length} ${cell.assessments.length === 1 ? "avaliação" : "avaliações"}`,
      );
    }
  }
  return `${visibleLead} — ${details.join(", ")}`;
}
