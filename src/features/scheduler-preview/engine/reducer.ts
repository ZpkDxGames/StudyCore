import { PT_BR_COPY, type SchedulerCopy } from "../i18n/pt-BR";
import type {
  CivilDate,
  ScheduleItem,
  SchedulerPreviewAction,
  SchedulerPreviewState,
  SchedulerTheme,
  SchedulerViewMode,
} from "../types";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  makeOccurrenceId,
} from "./conflicts";
import {
  createFictionalWeekFixture,
  FIXTURE_TODAY,
  WEDNESDAY_LAB_ITEM_ID,
} from "./fixture";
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
}

function pickDefaultOccurrenceForDate(
  items: readonly ScheduleItem[],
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
  const items = fixtureLoaded ? createFictionalWeekFixture() : [];
  const selectedDate = options.selectedDate ?? FIXTURE_TODAY;
  const selectedOccurrenceId = fixtureLoaded
    ? makeOccurrenceId(WEDNESDAY_LAB_ITEM_ID, FIXTURE_TODAY)
    : null;

  return {
    fixtureLoaded,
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
      const items = createFictionalWeekFixture();
      const selectedDate = FIXTURE_TODAY;
      return {
        ...state,
        fixtureLoaded: true,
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
      const items = createFictionalWeekFixture();
      return {
        ...state,
        fixtureLoaded: true,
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
      const targetIndex = state.items.findIndex(
        (item) => item.id === action.itemId && !item.allDay && item.movable,
      );
      if (targetIndex === -1) {
        return state;
      }
      const target = state.items[targetIndex];
      if (!target || target.allDay || !target.movable || target.date === null) {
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

      const updatedItems: ScheduleItem[] = state.items.map((item, idx) =>
        idx === targetIndex && !item.allDay
          ? {
              ...item,
              startMinutes: action.proposedStartMinutes,
              endMinutes: action.proposedEndMinutes,
            }
          : item,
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
        items: updatedItems,
        // Preserve selected day and event context cleanly.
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

      const updatedItems: ScheduleItem[] = state.items.map((item) =>
        item.id === undo.itemId && !item.allDay
          ? {
              ...item,
              startMinutes: undo.previousStartMinutes,
              endMinutes: undo.previousEndMinutes,
            }
          : item,
      );

      const afterDay = expandScheduleForDate(updatedItems, undo.date);
      const afterConflicts = detectConflictsForDay(afterDay.timed);
      const previousRange = formatTimeRange24h(
        undo.previousStartMinutes,
        undo.previousEndMinutes,
      );

      return {
        ...state,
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
  }
}
