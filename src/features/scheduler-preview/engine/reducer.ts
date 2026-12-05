import type {
  Assignment,
  AssignmentStatus,
  StudySession,
  Subject,
  SubjectStatus,
} from "@/types";
import { PT_BR_COPY, type SchedulerCopy } from "../i18n/pt-BR";
import type {
  CivilDate,
  DailyWorkSection,
  SchedulerPreviewAction,
  SchedulerPreviewState,
  SchedulerTheme,
  SchedulerViewMode,
  TimedScheduleItem,
} from "../types";
import {
  attachSubjectLinksToBaseSchedule,
  canDeletePreviewSubject,
  createFictionalStudySessions,
  createOptedInGradedPerformanceSample,
} from "./academic-tools";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  makeOccurrenceId,
} from "./conflicts";
import {
  buildEffectiveScheduleItems,
  createFictionalDailyWorkFixture,
} from "./daily-work";
import { FIXTURE_TODAY, WEDNESDAY_LAB_ITEM_ID } from "./fixture";
import {
  addDaysToCivilDate,
  formatAccessibleDayLabel,
  formatTimeRange24h,
  formatWeekRangeHeading,
  getWeekDates,
} from "./time";

export interface InitialSchedulerOptions {
  readonly fixtureLoaded?: boolean;
  readonly theme?: SchedulerTheme;
  readonly viewMode?: SchedulerViewMode;
  readonly selectedDate?: CivilDate;
  readonly activeSection?: DailyWorkSection;
}

function pickDefaultOccurrenceForDate(
  items: SchedulerPreviewState["items"],
  date: CivilDate,
): string | null {
  const expanded = expandScheduleForDate(items, date);
  const conflicts = detectConflictsForDay(expanded.timed);
  const firstConflict = conflicts[0];
  if (firstConflict) {
    return firstConflict.fixedOccurrenceId ?? firstConflict.firstOccurrenceId;
  }
  return expanded.timed[0]?.occurrenceId ?? null;
}

export function createInitialSchedulerState(
  options: InitialSchedulerOptions = {},
): SchedulerPreviewState {
  const fixtureLoaded = options.fixtureLoaded ?? false;
  const fixture = fixtureLoaded ? createFictionalDailyWorkFixture() : null;
  const baseScheduleItems = fixture
    ? attachSubjectLinksToBaseSchedule(fixture.baseScheduleItems)
    : [];
  const subjects = fixture ? fixture.subjects : [];
  const assignments = fixture ? fixture.assignments : [];
  const assessments = fixture ? fixture.assessments : [];
  const studySessions = fixtureLoaded ? createFictionalStudySessions() : [];
  const assessmentScheduleMeta = fixture ? fixture.assessmentScheduleMeta : {};
  const items = fixtureLoaded
    ? buildEffectiveScheduleItems(
        baseScheduleItems,
        subjects,
        assignments,
        assessments,
        assessmentScheduleMeta,
      )
    : [];
  const selectedDate = options.selectedDate ?? FIXTURE_TODAY;
  const selectedOccurrenceId = fixtureLoaded
    ? makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY)
    : null;

  return {
    fixtureLoaded,
    activeSection: options.activeSection ?? "plan",
    baseScheduleItems,
    subjects,
    assignments,
    assessments,
    studySessions,
    gradedPerformanceSampleLoaded: false,
    assessmentScheduleMeta,
    items,
    selectedDate,
    selectedOccurrenceId:
      fixtureLoaded && selectedDate === FIXTURE_TODAY
        ? selectedOccurrenceId
        : pickDefaultOccurrenceForDate(items, selectedDate),
    viewMode: options.viewMode ?? "week",
    theme: options.theme ?? "light",
    navDirection: "none",
    navSequence: 0,
    lastReschedule: null,
    highlightedItemId: null,
    highlightKind: null,
    highlightSequence: 0,
    liveAnnouncement: "",
    announcementSequence: 0,
  };
}

export function schedulerPreviewReducer(
  state: SchedulerPreviewState,
  action: SchedulerPreviewAction,
  copy: SchedulerCopy = PT_BR_COPY,
): SchedulerPreviewState {
  switch (action.type) {
    case "LOAD_FICTIONAL_FIXTURE": {
      const fixture = createFictionalDailyWorkFixture();
      const baseScheduleItems = attachSubjectLinksToBaseSchedule(
        fixture.baseScheduleItems,
      );
      const studySessions = createFictionalStudySessions();
      const items = buildEffectiveScheduleItems(
        baseScheduleItems,
        fixture.subjects,
        fixture.assignments,
        fixture.assessments,
        fixture.assessmentScheduleMeta,
      );
      const selectedDate = FIXTURE_TODAY;
      return {
        ...state,
        fixtureLoaded: true,
        baseScheduleItems,
        subjects: fixture.subjects,
        assignments: fixture.assignments,
        assessments: fixture.assessments,
        studySessions,
        gradedPerformanceSampleLoaded: false,
        assessmentScheduleMeta: fixture.assessmentScheduleMeta,
        items,
        selectedDate,
        selectedOccurrenceId: makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, selectedDate),
        navDirection: "none",
        lastReschedule: null,
        highlightedItemId: null,
        highlightKind: null,
        liveAnnouncement: copy.announcements.fixtureLoaded,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "CLEAR_FIXTURE": {
      return {
        ...state,
        fixtureLoaded: false,
        baseScheduleItems: [],
        subjects: [],
        assignments: [],
        assessments: [],
        studySessions: [],
        gradedPerformanceSampleLoaded: false,
        assessmentScheduleMeta: {},
        items: [],
        selectedDate: FIXTURE_TODAY,
        selectedOccurrenceId: null,
        navDirection: "none",
        lastReschedule: null,
        highlightedItemId: null,
        highlightKind: null,
        liveAnnouncement: copy.announcements.fixtureCleared,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "RESET_FIXTURE": {
      const fixture = createFictionalDailyWorkFixture();
      const baseScheduleItems = attachSubjectLinksToBaseSchedule(
        fixture.baseScheduleItems,
      );
      const studySessions = createFictionalStudySessions();
      const items = buildEffectiveScheduleItems(
        baseScheduleItems,
        fixture.subjects,
        fixture.assignments,
        fixture.assessments,
        fixture.assessmentScheduleMeta,
      );
      return {
        ...state,
        fixtureLoaded: true,
        baseScheduleItems,
        subjects: fixture.subjects,
        assignments: fixture.assignments,
        assessments: fixture.assessments,
        studySessions,
        gradedPerformanceSampleLoaded: false,
        assessmentScheduleMeta: fixture.assessmentScheduleMeta,
        items,
        selectedDate: FIXTURE_TODAY,
        selectedOccurrenceId: makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY),
        navDirection: "none",
        lastReschedule: null,
        highlightedItemId: null,
        highlightKind: null,
        liveAnnouncement: copy.announcements.fixtureReset,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "SET_SECTION": {
      if (action.section === state.activeSection) {
        return state;
      }
      return {
        ...state,
        activeSection: action.section,
      };
    }

    case "SELECT_DATE": {
      const direction =
        action.date > state.selectedDate
          ? "forward"
          : action.date < state.selectedDate
            ? "backward"
            : "none";
      const expanded = expandScheduleForDate(state.items, action.date);
      const conflicts = detectConflictsForDay(expanded.timed);
      const nextOccurrenceId =
        action.autoSelectEvent === false
          ? null
          : pickDefaultOccurrenceForDate(state.items, action.date);

      return {
        ...state,
        selectedDate: action.date,
        selectedOccurrenceId: nextOccurrenceId,
        navDirection: direction,
        navSequence:
          direction === "none" ? state.navSequence : state.navSequence + 1,
        liveAnnouncement: copy.announcements.daySelected(
          formatAccessibleDayLabel(action.date, copy),
          conflicts.length,
        ),
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "NAVIGATE_WEEK": {
      const nextDate = addDaysToCivilDate(state.selectedDate, action.deltaWeeks * 7);
      const weekDates = getWeekDates(nextDate);
      return {
        ...state,
        selectedDate: nextDate,
        selectedOccurrenceId: pickDefaultOccurrenceForDate(state.items, nextDate),
        navDirection: action.deltaWeeks > 0 ? "forward" : "backward",
        navSequence: state.navSequence + 1,
        liveAnnouncement: copy.announcements.weekChanged(
          formatWeekRangeHeading(weekDates, copy),
        ),
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "JUMP_TO_TODAY": {
      const direction =
        FIXTURE_TODAY > state.selectedDate
          ? "forward"
          : FIXTURE_TODAY < state.selectedDate
            ? "backward"
            : "none";
      const nextOccurrenceId = state.fixtureLoaded
        ? pickDefaultOccurrenceForDate(state.items, FIXTURE_TODAY)
        : null;
      return {
        ...state,
        selectedDate: FIXTURE_TODAY,
        selectedOccurrenceId: nextOccurrenceId,
        navDirection: direction,
        navSequence:
          direction === "none" ? state.navSequence : state.navSequence + 1,
        liveAnnouncement: copy.announcements.jumpedToToday(
          formatAccessibleDayLabel(FIXTURE_TODAY, copy),
        ),
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "SELECT_OCCURRENCE": {
      const nextDate = action.date ?? state.selectedDate;
      return {
        ...state,
        selectedDate: nextDate,
        selectedOccurrenceId: action.occurrenceId,
      };
    }

    case "CLEAR_SELECTED_OCCURRENCE": {
      return {
        ...state,
        selectedOccurrenceId: null,
      };
    }

    case "SET_VIEW_MODE": {
      if (action.viewMode === state.viewMode) {
        return state;
      }
      return {
        ...state,
        viewMode: action.viewMode,
      };
    }

    case "SET_THEME": {
      if (action.theme === state.theme) {
        return state;
      }
      return {
        ...state,
        theme: action.theme,
      };
    }

    case "CONFIRM_RESCHEDULE": {
      const targetIndex = state.baseScheduleItems.findIndex(
        (item) => item.id === action.itemId && item.movable,
      );
      if (targetIndex === -1) {
        return state;
      }
      const target = state.baseScheduleItems[targetIndex];
      if (!target || !target.movable || target.date === null) {
        return state;
      }
      if (action.proposedEndMinutes <= action.proposedStartMinutes) {
        return state;
      }

      const targetDate = target.date;
      const beforeDay = expandScheduleForDate(state.items, targetDate);
      const beforeConflicts = detectConflictsForDay(beforeDay.timed);
      const relevantConflict = beforeConflicts.find(
        (conflict) =>
          conflict.firstItemId === target.id || conflict.secondItemId === target.id,
      );
      const fixedOccurrence = relevantConflict?.fixedOccurrenceId
        ? beforeDay.timed.find(
            (occ) => occ.occurrenceId === relevantConflict.fixedOccurrenceId,
          ) ?? null
        : null;

      const updatedBaseItems: TimedScheduleItem[] = state.baseScheduleItems.map(
        (item, idx) =>
          idx === targetIndex
            ? {
                ...item,
                startMinutes: action.proposedStartMinutes,
                endMinutes: action.proposedEndMinutes,
              }
            : item,
      );

      const updatedItems = buildEffectiveScheduleItems(
        updatedBaseItems,
        state.subjects,
        state.assignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );

      const afterDay = expandScheduleForDate(updatedItems, targetDate);
      const afterConflicts = detectConflictsForDay(afterDay.timed);
      const targetOccurrenceId = makeOccurrenceId(target.id, targetDate);

      const revision = (state.lastReschedule?.revision ?? 0) + 1;
      const newRange = formatTimeRange24h(
        action.proposedStartMinutes,
        action.proposedEndMinutes,
      );
      const fixedRange = fixedOccurrence
        ? formatTimeRange24h(
            fixedOccurrence.startMinutes,
            fixedOccurrence.endMinutes,
          )
        : null;

      return {
        ...state,
        baseScheduleItems: updatedBaseItems,
        items: updatedItems,
        selectedDate: state.selectedDate,
        selectedOccurrenceId: state.selectedOccurrenceId ?? targetOccurrenceId,
        lastReschedule: {
          itemId: target.id,
          occurrenceId: targetOccurrenceId,
          title: target.title,
          date: targetDate,
          previousStartMinutes: target.startMinutes,
          previousEndMinutes: target.endMinutes,
          newStartMinutes: action.proposedStartMinutes,
          newEndMinutes: action.proposedEndMinutes,
          revision,
        },
        highlightedItemId: target.id,
        highlightKind: "moved",
        highlightSequence: state.highlightSequence + 1,
        liveAnnouncement: copy.announcements.rescheduled(
          target.title,
          newRange,
          afterConflicts.length,
          fixedOccurrence?.title ?? null,
          fixedRange,
        ),
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "UNDO_RESCHEDULE": {
      const undo = state.lastReschedule;
      if (!undo) {
        return state;
      }

      const updatedBaseItems: TimedScheduleItem[] = state.baseScheduleItems.map(
        (item) =>
          item.id === undo.itemId
            ? {
                ...item,
                startMinutes: undo.previousStartMinutes,
                endMinutes: undo.previousEndMinutes,
              }
            : item,
      );

      const updatedItems = buildEffectiveScheduleItems(
        updatedBaseItems,
        state.subjects,
        state.assignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );

      const afterDay = expandScheduleForDate(updatedItems, undo.date);
      const afterConflicts = detectConflictsForDay(afterDay.timed);
      const previousRange = formatTimeRange24h(
        undo.previousStartMinutes,
        undo.previousEndMinutes,
      );

      return {
        ...state,
        baseScheduleItems: updatedBaseItems,
        items: updatedItems,
        selectedDate: state.selectedDate,
        selectedOccurrenceId: state.selectedOccurrenceId ?? undo.occurrenceId,
        lastReschedule: null,
        highlightedItemId: undo.itemId,
        highlightKind: "undone",
        highlightSequence: state.highlightSequence + 1,
        liveAnnouncement: copy.announcements.undone(
          undo.title,
          previousRange,
          afterConflicts.length,
        ),
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "ADD_ASSIGNMENT": {
      const targetSubject = state.subjects.find(
        (s) => s.id === action.input.subjectId,
      );
      if (!targetSubject || targetSubject.status !== "active") {
        return state;
      }
      const nextAssignments = [
        ...state.assignments,
        {
          id: action.id,
          subjectId: action.input.subjectId,
          title: action.input.title.trim(),
          dueDate: action.input.dueDate,
          priority: action.input.priority,
          status: action.input.status ?? "pending",
          description: action.input.description?.trim() || undefined,
        },
      ];
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        nextAssignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        assignments: nextAssignments,
        items: nextItems,
        liveAnnouncement: `Atividade ${action.input.title.trim()} cadastrada em memória.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "UPDATE_ASSIGNMENT": {
      const existing = state.assignments.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextSubjectId = action.input.subjectId ?? existing.subjectId;
      const targetSubject = state.subjects.find((s) => s.id === nextSubjectId);
      if (
        !targetSubject ||
        (targetSubject.status !== "active" &&
          nextSubjectId !== existing.subjectId)
      ) {
        return state;
      }
      const updatedTitle =
        action.input.title !== undefined
          ? action.input.title.trim()
          : existing.title;
      const nextAssignments = state.assignments.map((item) =>
        item.id === action.id
          ? {
              ...item,
              subjectId: nextSubjectId,
              title: updatedTitle,
              dueDate: action.input.dueDate ?? item.dueDate,
              priority: action.input.priority ?? item.priority,
              status: action.input.status ?? item.status,
              description:
                action.input.description !== undefined
                  ? action.input.description.trim() || undefined
                  : item.description,
            }
          : item,
      );
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        nextAssignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        assignments: nextAssignments,
        items: nextItems,
        liveAnnouncement: `Atividade ${updatedTitle} atualizada.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "TOGGLE_ASSIGNMENT_STATUS": {
      const existing = state.assignments.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextStatus: AssignmentStatus =
        existing.status === "completed" ? "pending" : "completed";
      const nextAssignments: readonly Assignment[] = state.assignments.map(
        (item): Assignment =>
          item.id === action.id ? { ...item, status: nextStatus } : item,
      );
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        nextAssignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        assignments: nextAssignments,
        items: nextItems,
        liveAnnouncement:
          nextStatus === "completed"
            ? `Atividade ${existing.title} concluída.`
            : `Atividade ${existing.title} reaberta como pendente.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "DELETE_ASSIGNMENT": {
      const existing = state.assignments.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextAssignments = state.assignments.filter(
        (item) => item.id !== action.id,
      );
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        nextAssignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        assignments: nextAssignments,
        items: nextItems,
        liveAnnouncement: `Atividade ${existing.title} excluída.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "ADD_ASSESSMENT": {
      const targetSubject = state.subjects.find(
        (s) => s.id === action.input.subjectId,
      );
      if (!targetSubject || targetSubject.status !== "active") {
        return state;
      }
      const nextAssessments = [
        ...state.assessments,
        {
          id: action.id,
          subjectId: action.input.subjectId,
          title: action.input.title.trim(),
          date: action.input.date,
          grade: action.input.grade,
          weight: action.input.weight,
        },
      ];
      const nextMeta = action.scheduleMeta
        ? { ...state.assessmentScheduleMeta, [action.id]: action.scheduleMeta }
        : state.assessmentScheduleMeta;
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        state.assignments,
        nextAssessments,
        nextMeta,
      );
      return {
        ...state,
        assessments: nextAssessments,
        assessmentScheduleMeta: nextMeta,
        items: nextItems,
        liveAnnouncement: `Avaliação ${action.input.title.trim()} cadastrada em memória.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "UPDATE_ASSESSMENT": {
      const existing = state.assessments.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextSubjectId = action.input.subjectId ?? existing.subjectId;
      if (!state.subjects.some((s) => s.id === nextSubjectId)) {
        return state;
      }
      const updatedTitle =
        action.input.title !== undefined
          ? action.input.title.trim()
          : existing.title;
      const nextAssessments = state.assessments.map((item) =>
        item.id === action.id
          ? {
              ...item,
              subjectId: nextSubjectId,
              title: updatedTitle,
              date: action.input.date ?? item.date,
              grade:
                action.input.grade !== undefined
                  ? action.input.grade
                  : item.grade,
              weight: action.input.weight ?? item.weight,
            }
          : item,
      );
      let nextMeta = state.assessmentScheduleMeta;
      if (action.scheduleMeta !== undefined) {
        if (action.scheduleMeta === null) {
          const rest = { ...state.assessmentScheduleMeta };
          delete rest[action.id];
          nextMeta = rest;
        } else {
          nextMeta = {
            ...state.assessmentScheduleMeta,
            [action.id]: action.scheduleMeta,
          };
        }
      }
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        state.assignments,
        nextAssessments,
        nextMeta,
      );
      return {
        ...state,
        assessments: nextAssessments,
        assessmentScheduleMeta: nextMeta,
        items: nextItems,
        liveAnnouncement: `Avaliação ${updatedTitle} atualizada.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "DELETE_ASSESSMENT": {
      const existing = state.assessments.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextAssessments = state.assessments.filter(
        (item) => item.id !== action.id,
      );
      const restMeta = { ...state.assessmentScheduleMeta };
      delete restMeta[action.id];
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        state.assignments,
        nextAssessments,
        restMeta,
      );
      const clearedSelected =
        state.selectedOccurrenceId?.startsWith(`${action.id}@`)
          ? null
          : state.selectedOccurrenceId;
      return {
        ...state,
        assessments: nextAssessments,
        assessmentScheduleMeta: restMeta,
        items: nextItems,
        selectedOccurrenceId: clearedSelected,
        liveAnnouncement: `Avaliação ${existing.title} excluída.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "ADD_SUBJECT": {
      const trimmedName = action.input.name.trim();
      if (!trimmedName) {
        return state;
      }
      const nextSubject: Subject = {
        id: action.id,
        name: trimmedName,
        color: action.input.color,
        teacher: action.input.teacher?.trim() || undefined,
        term: action.input.term?.trim() || undefined,
        status: "active",
      };
      const nextSubjects: readonly Subject[] = [...state.subjects, nextSubject];
      return {
        ...state,
        subjects: nextSubjects,
        liveAnnouncement: `Disciplina ${trimmedName} cadastrada em memória.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "UPDATE_SUBJECT": {
      const existing = state.subjects.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const updatedName =
        action.input.name !== undefined
          ? action.input.name.trim()
          : existing.name;
      if (!updatedName) {
        return state;
      }
      const nextSubjects: readonly Subject[] = state.subjects.map(
        (item): Subject =>
          item.id === action.id
            ? {
                ...item,
                name: updatedName,
                color: action.input.color ?? item.color,
                teacher:
                  action.input.teacher !== undefined
                    ? action.input.teacher.trim() || undefined
                    : item.teacher,
                term:
                  action.input.term !== undefined
                    ? action.input.term.trim() || undefined
                    : item.term,
                status: action.input.status ?? item.status,
              }
            : item,
      );
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        nextSubjects,
        state.assignments,
        state.assessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        subjects: nextSubjects,
        items: nextItems,
        liveAnnouncement: `Disciplina ${updatedName} atualizada.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "TOGGLE_SUBJECT_ARCHIVE": {
      const existing = state.subjects.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const nextStatus: SubjectStatus =
        existing.status === "archived" ? "active" : "archived";
      const nextSubjects: readonly Subject[] = state.subjects.map(
        (item): Subject =>
          item.id === action.id ? { ...item, status: nextStatus } : item,
      );
      return {
        ...state,
        subjects: nextSubjects,
        liveAnnouncement:
          nextStatus === "archived"
            ? `Disciplina ${existing.name} arquivada. Histórico preservado.`
            : `Disciplina ${existing.name} reativada.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "DELETE_SUBJECT": {
      const existing = state.subjects.find((item) => item.id === action.id);
      if (!existing) {
        return state;
      }
      const check = canDeletePreviewSubject(action.id, {
        baseScheduleItems: state.baseScheduleItems,
        assignments: state.assignments,
        assessments: state.assessments,
        studySessions: state.studySessions,
      });
      if (!check.allowed) {
        return {
          ...state,
          liveAnnouncement:
            check.message ??
            `Não é possível excluir ${existing.name} porque há registros vinculados.`,
          announcementSequence: state.announcementSequence + 1,
        };
      }
      const nextSubjects = state.subjects.filter(
        (item) => item.id !== action.id,
      );
      return {
        ...state,
        subjects: nextSubjects,
        liveAnnouncement: `Disciplina ${existing.name} excluída.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "ADD_STUDY_SESSION": {
      const targetSubject = state.subjects.find(
        (s) => s.id === action.input.subjectId,
      );
      if (
        !targetSubject ||
        targetSubject.status !== "active" ||
        !Number.isInteger(action.input.durationMinutes) ||
        action.input.durationMinutes <= 0
      ) {
        return state;
      }
      const nextSession: StudySession = {
        id: action.id,
        subjectId: action.input.subjectId,
        date: action.input.date,
        durationMinutes: action.input.durationMinutes,
        notes: action.input.notes?.trim() || undefined,
      };
      return {
        ...state,
        studySessions: [...state.studySessions, nextSession],
        liveAnnouncement: `Sessão de ${action.input.durationMinutes} min registrada para ${targetSubject.name}.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "UPDATE_STUDY_SESSION": {
      const existing = state.studySessions.find(
        (item) => item.id === action.id,
      );
      if (!existing) {
        return state;
      }
      const nextSubjectId = action.input.subjectId ?? existing.subjectId;
      const targetSubject = state.subjects.find((s) => s.id === nextSubjectId);
      if (
        !targetSubject ||
        (targetSubject.status !== "active" &&
          nextSubjectId !== existing.subjectId)
      ) {
        return state;
      }
      const nextDuration =
        action.input.durationMinutes ?? existing.durationMinutes;
      if (!Number.isInteger(nextDuration) || nextDuration <= 0) {
        return state;
      }
      const nextSessions: readonly StudySession[] = state.studySessions.map(
        (item): StudySession =>
          item.id === action.id
            ? {
                ...item,
                subjectId: nextSubjectId,
                date: action.input.date ?? item.date,
                durationMinutes: nextDuration,
                notes:
                  action.input.notes !== undefined
                    ? action.input.notes.trim() || undefined
                    : item.notes,
              }
            : item,
      );
      return {
        ...state,
        studySessions: nextSessions,
        liveAnnouncement: `Sessão de estudo atualizada (${nextDuration} min em ${targetSubject.name}).`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "DELETE_STUDY_SESSION": {
      const existing = state.studySessions.find(
        (item) => item.id === action.id,
      );
      if (!existing) {
        return state;
      }
      const nextSessions = state.studySessions.filter(
        (item) => item.id !== action.id,
      );
      return {
        ...state,
        studySessions: nextSessions,
        liveAnnouncement: `Sessão de ${existing.durationMinutes} min excluída.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "LOAD_GRADED_PERFORMANCE_SAMPLE": {
      if (!state.fixtureLoaded || state.gradedPerformanceSampleLoaded) {
        return state;
      }
      const existingIds = new Set(state.assessments.map((a) => a.id));
      const subjectIds = new Set(state.subjects.map((s) => s.id));
      const additions = createOptedInGradedPerformanceSample().filter(
        (sample) =>
          !existingIds.has(sample.id) && subjectIds.has(sample.subjectId),
      );
      const nextAssessments = [...state.assessments, ...additions];
      const nextItems = buildEffectiveScheduleItems(
        state.baseScheduleItems,
        state.subjects,
        state.assignments,
        nextAssessments,
        state.assessmentScheduleMeta,
      );
      return {
        ...state,
        assessments: nextAssessments,
        gradedPerformanceSampleLoaded: true,
        items: nextItems,
        liveAnnouncement:
          "Exemplo fictício com pesos mistos e nota zero carregado em memória para Desempenho.",
        announcementSequence: state.announcementSequence + 1,
      };
    }

    case "JUMP_TO_SCHEDULE_DATE": {
      const targetOccurrence =
        action.occurrenceId ??
        pickDefaultOccurrenceForDate(state.items, action.date);
      return {
        ...state,
        activeSection: "plan",
        selectedDate: action.date,
        selectedOccurrenceId: targetOccurrence,
        navDirection: "none",
        liveAnnouncement: `Agenda aberta em ${formatAccessibleDayLabel(action.date, copy)}.`,
        announcementSequence: state.announcementSequence + 1,
      };
    }
  }
}
