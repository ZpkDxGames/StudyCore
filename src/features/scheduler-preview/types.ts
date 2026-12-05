import type {
  Assessment,
  Assignment,
  CreateAssessmentInput,
  CreateAssignmentInput,
  CreateStudySessionInput,
  CreateSubjectInput,
  StudySession,
  Subject,
  UpdateAssessmentInput,
  UpdateAssignmentInput,
  UpdateStudySessionInput,
  UpdateSubjectInput,
} from "@/types";

export type ScheduleItemKind = "class" | "study" | "assessment" | "deadline";

export type ScheduleTone = "indigo" | "sky" | "sage" | "violet" | "neutral";

/** ISO weekday: 1 = Monday ... 7 = Sunday */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Local civil date in YYYY-MM-DD format (interpreted in America/Sao_Paulo). */
export type CivilDate = string;

export interface WeeklyRecurrenceRule {
  readonly frequency: "weekly";
  readonly weekday: IsoWeekday;
  readonly startDate: CivilDate;
  readonly endDate: CivilDate;
}

export interface TimedScheduleItem {
  readonly id: string;
  readonly title: string;
  readonly subjectLabel: string;
  /** Optional authoritative subject linkage (`null` or absent for legacy/unlinked items). */
  readonly subjectId?: string | null;
  /** When true, the rendered schedule title mirrors the linked Subject.name on rename. */
  readonly titleMirrorsSubject?: boolean;
  readonly kind: Exclude<ScheduleItemKind, "deadline">;
  readonly tone: ScheduleTone;
  readonly allDay: false;
  /** Fixed single date when recurrence is null. */
  readonly date: CivilDate | null;
  readonly recurrence: WeeklyRecurrenceRule | null;
  /** Minutes from 00:00 (0..1440), half-open [startMinutes, endMinutes). */
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly location?: string;
  readonly movable: boolean;
}

export interface AllDayScheduleItem {
  readonly id: string;
  readonly title: string;
  readonly subjectLabel: string;
  readonly kind: "deadline";
  readonly tone: ScheduleTone;
  readonly allDay: true;
  readonly date: CivilDate;
  readonly recurrence: null;
  readonly movable: false;
}

export type ScheduleItem = TimedScheduleItem | AllDayScheduleItem;

export interface TimedOccurrence {
  readonly occurrenceId: string;
  readonly itemId: string;
  readonly title: string;
  readonly subjectLabel: string;
  readonly kind: Exclude<ScheduleItemKind, "deadline">;
  readonly tone: ScheduleTone;
  readonly allDay: false;
  readonly date: CivilDate;
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly location?: string;
  readonly movable: boolean;
  readonly isRecurring: boolean;
}

export interface AllDayOccurrence {
  readonly occurrenceId: string;
  readonly itemId: string;
  readonly title: string;
  readonly subjectLabel: string;
  readonly kind: "deadline";
  readonly tone: ScheduleTone;
  readonly allDay: true;
  readonly date: CivilDate;
  readonly movable: false;
  readonly isRecurring: false;
}

export type ScheduleOccurrence = TimedOccurrence | AllDayOccurrence;

export interface TimeConflict {
  readonly id: string;
  readonly date: CivilDate;
  readonly overlapStartMinutes: number;
  readonly overlapEndMinutes: number;
  readonly overlapDurationMinutes: number;
  readonly firstOccurrenceId: string;
  readonly secondOccurrenceId: string;
  readonly firstItemId: string;
  readonly secondItemId: string;
  /** Movable study block involved in this conflict, if exactly one or more is movable. */
  readonly movableOccurrenceId: string | null;
  /** Fixed occurrence (e.g. recurring weekly class) that must remain anchored. */
  readonly fixedOccurrenceId: string | null;
}

export interface SlotProposal {
  readonly targetItemId: string;
  readonly targetOccurrenceId: string;
  readonly targetTitle: string;
  readonly fixedTitle: string | null;
  readonly date: CivilDate;
  readonly currentStartMinutes: number;
  readonly currentEndMinutes: number;
  readonly proposedStartMinutes: number;
  readonly proposedEndMinutes: number;
  readonly reason: "after_conflict" | "before_conflict";
}

export interface PositionedOccurrence {
  readonly occurrence: TimedOccurrence;
  readonly columnIndex: number;
  readonly columnCount: number;
  readonly hasConflict: boolean;
}

export interface UndoRescheduleRecord {
  readonly itemId: string;
  readonly occurrenceId: string;
  readonly title: string;
  readonly date: CivilDate;
  readonly previousStartMinutes: number;
  readonly previousEndMinutes: number;
  readonly newStartMinutes: number;
  readonly newEndMinutes: number;
  readonly revision: number;
}

export type SchedulerTheme = "light" | "dark" | "oled";
export type SchedulerViewMode = "week" | "day";
export type NavigationDirection = "none" | "forward" | "backward";
export type DailyWorkSection =
  | "plan"
  | "assignments"
  | "assessments"
  | "subjects"
  | "study"
  | "performance";

export interface AssessmentScheduleMeta {
  readonly startMinutes: number;
  readonly endMinutes: number;
  readonly location?: string;
}

export interface AssessmentReminder {
  readonly assessment: Assessment;
  readonly subjectName: string;
  readonly subjectColor: string;
  readonly daysUntil: number;
  readonly scheduleMeta: AssessmentScheduleMeta | null;
}

export interface SchedulerPreviewState {
  readonly fixtureLoaded: boolean;
  readonly activeSection: DailyWorkSection;
  /** Authoritative class & study block schedule entries (classes + movable study blocks). */
  readonly baseScheduleItems: readonly TimedScheduleItem[];
  /** Authoritative fictional subjects (read-only contract from @/types). */
  readonly subjects: readonly Subject[];
  /** Authoritative fictional assignments projected live onto the schedule all-day lane. */
  readonly assignments: readonly Assignment[];
  /** Authoritative fictional assessments projected live onto reminders and timed assessment blocks. */
  readonly assessments: readonly Assessment[];
  /** Authoritative logged actual study sessions (strictly separate from planned study blocks). */
  readonly studySessions: readonly StudySession[];
  /** True once the user opts into the past mixed-weight + zero-grade performance sample. */
  readonly gradedPerformanceSampleLoaded: boolean;
  /** Optional timetable time/location metadata keyed by Assessment.id. */
  readonly assessmentScheduleMeta: Readonly<Record<string, AssessmentScheduleMeta>>;
  /** Effective projected schedule items consumed by WeekClockGrid and WeekFocusView. */
  readonly items: readonly ScheduleItem[];
  readonly selectedDate: CivilDate;
  readonly selectedOccurrenceId: string | null;
  readonly viewMode: SchedulerViewMode;
  readonly theme: SchedulerTheme;
  readonly navDirection: NavigationDirection;
  readonly navSequence: number;
  readonly lastReschedule: UndoRescheduleRecord | null;
  readonly highlightedItemId: string | null;
  readonly highlightKind: "moved" | "undone" | null;
  readonly highlightSequence: number;
  readonly liveAnnouncement: string;
  readonly announcementSequence: number;
}

export type SchedulerPreviewAction =
  | { readonly type: "LOAD_FICTIONAL_FIXTURE" }
  | { readonly type: "CLEAR_FIXTURE" }
  | { readonly type: "RESET_FIXTURE" }
  | { readonly type: "SET_SECTION"; readonly section: DailyWorkSection }
  | { readonly type: "SELECT_DATE"; readonly date: CivilDate; readonly autoSelectEvent?: boolean }
  | { readonly type: "NAVIGATE_WEEK"; readonly deltaWeeks: -1 | 1 }
  | { readonly type: "JUMP_TO_TODAY" }
  | { readonly type: "SELECT_OCCURRENCE"; readonly occurrenceId: string; readonly date?: CivilDate }
  | { readonly type: "CLEAR_SELECTED_OCCURRENCE" }
  | { readonly type: "SET_VIEW_MODE"; readonly viewMode: SchedulerViewMode }
  | { readonly type: "SET_THEME"; readonly theme: SchedulerTheme }
  | {
      readonly type: "CONFIRM_RESCHEDULE";
      readonly itemId: string;
      readonly proposedStartMinutes: number;
      readonly proposedEndMinutes: number;
    }
  | { readonly type: "UNDO_RESCHEDULE" }
  | {
      readonly type: "ADD_ASSIGNMENT";
      readonly id: string;
      readonly input: CreateAssignmentInput;
    }
  | {
      readonly type: "UPDATE_ASSIGNMENT";
      readonly id: string;
      readonly input: UpdateAssignmentInput;
    }
  | { readonly type: "TOGGLE_ASSIGNMENT_STATUS"; readonly id: string }
  | { readonly type: "DELETE_ASSIGNMENT"; readonly id: string }
  | {
      readonly type: "ADD_ASSESSMENT";
      readonly id: string;
      readonly input: CreateAssessmentInput;
      readonly scheduleMeta?: AssessmentScheduleMeta | null;
    }
  | {
      readonly type: "UPDATE_ASSESSMENT";
      readonly id: string;
      readonly input: UpdateAssessmentInput;
      readonly scheduleMeta?: AssessmentScheduleMeta | null;
    }
  | { readonly type: "DELETE_ASSESSMENT"; readonly id: string }
  | {
      readonly type: "ADD_SUBJECT";
      readonly id: string;
      readonly input: CreateSubjectInput;
    }
  | {
      readonly type: "UPDATE_SUBJECT";
      readonly id: string;
      readonly input: UpdateSubjectInput;
    }
  | { readonly type: "TOGGLE_SUBJECT_ARCHIVE"; readonly id: string }
  | { readonly type: "DELETE_SUBJECT"; readonly id: string }
  | {
      readonly type: "ADD_STUDY_SESSION";
      readonly id: string;
      readonly input: CreateStudySessionInput;
    }
  | {
      readonly type: "UPDATE_STUDY_SESSION";
      readonly id: string;
      readonly input: UpdateStudySessionInput;
    }
  | { readonly type: "DELETE_STUDY_SESSION"; readonly id: string }
  | { readonly type: "LOAD_GRADED_PERFORMANCE_SAMPLE" }
  | {
      readonly type: "JUMP_TO_SCHEDULE_DATE";
      readonly date: CivilDate;
      readonly occurrenceId?: string | null;
    };
