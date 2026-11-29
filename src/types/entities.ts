/**
 * Civil local date string in YYYY-MM-DD format (no timezone offset).
 */
export type LocalDateString = string;

export type SubjectStatus = "active" | "archived";

export type AssignmentPriority = "low" | "medium" | "high";

export type AssignmentStatus = "pending" | "completed";

export type ThemePreference = "light" | "dark" | "system";

export interface Subject {
  id: string;
  name: string;
  color: string;
  teacher?: string;
  term?: string;
  status: SubjectStatus;
}

export interface Assignment {
  id: string;
  subjectId: string;
  title: string;
  dueDate: LocalDateString;
  priority: AssignmentPriority;
  status: AssignmentStatus;
  description?: string;
}

export interface Assessment {
  id: string;
  subjectId: string;
  title: string;
  date: LocalDateString;
  grade: number | null;
  weight: number;
}

export interface StudySession {
  id: string;
  subjectId: string;
  date: LocalDateString;
  durationMinutes: number;
  notes?: string;
}

export interface Preferences {
  theme: ThemePreference;
}

export interface CreateSubjectInput {
  name: string;
  color: string;
  teacher?: string;
  term?: string;
}

export interface UpdateSubjectInput {
  name?: string;
  color?: string;
  teacher?: string;
  term?: string;
  status?: SubjectStatus;
}

export interface CreateAssignmentInput {
  subjectId: string;
  title: string;
  dueDate: LocalDateString;
  priority: AssignmentPriority;
  status?: AssignmentStatus;
  description?: string;
}

export interface UpdateAssignmentInput {
  subjectId?: string;
  title?: string;
  dueDate?: LocalDateString;
  priority?: AssignmentPriority;
  status?: AssignmentStatus;
  description?: string;
}

export interface CreateAssessmentInput {
  subjectId: string;
  title: string;
  date: LocalDateString;
  grade: number | null;
  weight: number;
}

export interface UpdateAssessmentInput {
  subjectId?: string;
  title?: string;
  date?: LocalDateString;
  grade?: number | null;
  weight?: number;
}

export interface CreateStudySessionInput {
  subjectId: string;
  date: LocalDateString;
  durationMinutes: number;
  notes?: string;
}

export interface UpdateStudySessionInput {
  subjectId?: string;
  date?: LocalDateString;
  durationMinutes?: number;
  notes?: string;
}
