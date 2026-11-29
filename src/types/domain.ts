import type { Assignment, LocalDateString, Subject } from "./entities";

export interface LocalDateParts {
  year: number;
  month: number;
  day: number;
}

export interface WeekBounds {
  start: LocalDateString;
  end: LocalDateString;
  days: LocalDateString[];
}

export interface DailyStudyEntry {
  date: LocalDateString;
  weekdayShortLabel: string;
  totalMinutes: number;
}

export interface SubjectStudySummary {
  subjectId: string;
  subjectName: string;
  color: string;
  isArchived: boolean;
  totalMinutes: number;
  percentage: number;
}

export interface SubjectDependencyCounts {
  assignments: number;
  assessments: number;
  studySessions: number;
  total: number;
}

export interface DeleteSubjectCheck {
  allowed: boolean;
  counts: SubjectDependencyCounts;
  message: string | null;
}

export interface SubjectDisplayMeta {
  id: string;
  name: string;
  color: string;
  isArchived: boolean;
  statusLabel: "Ativa" | "Arquivada";
}

export interface DashboardMetrics {
  activeSubjectsCount: number;
  archivedSubjectsCount: number;
  pendingAssignmentsCount: number;
  overdueAssignmentsCount: number;
  archivedPendingAssignmentsCount: number;
  upcomingAssignments: Assignment[];
  overallAverage: number | null;
  weeklyStudyMinutes: number;
}

export interface DateRange {
  start: LocalDateString;
  end: LocalDateString;
}

export interface StudyCoreCollectionRef {
  subjects: readonly Subject[];
  assignments: readonly Assignment[];
}

export interface SubjectAcademicSummary {
  subject: Subject;
  average: number | null;
  formattedAverage: string;
  gradedCount: number;
  ungradedCount: number;
  pendingAssignmentsCount: number;
  overdueAssignmentsCount: number;
  completedAssignmentsCount: number;
  totalStudyMinutes: number;
  dependencies: SubjectDependencyCounts;
}

export interface PerformanceSubjectGradePoint {
  subjectId: string;
  subjectName: string;
  average: number;
  formattedAverage: string;
  fill: string;
  gradedCount: number;
  ungradedCount: number;
}

export interface PerformanceGradeData {
  gradedActiveSubjects: PerformanceSubjectGradePoint[];
  ungradedActiveSubjects: Subject[];
  archivedSubjectsWithGrades: PerformanceSubjectGradePoint[];
}

export interface CalendarAssignmentItem {
  id: string;
  title: string;
  dueDate: LocalDateString;
  priority: Assignment["priority"];
  status: Assignment["status"];
  isOverdue: boolean;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  isSubjectArchived: boolean;
  description?: string;
}

export interface CalendarAssessmentItem {
  id: string;
  title: string;
  date: LocalDateString;
  grade: number | null;
  weight: number;
  subjectId: string;
  subjectName: string;
  subjectColor: string;
  isSubjectArchived: boolean;
}

export interface CalendarDayCell {
  date: LocalDateString;
  dayOfMonth: number;
  isCurrentMonth: boolean;
  isToday: boolean;
  assignments: CalendarAssignmentItem[];
  assessments: CalendarAssessmentItem[];
}
