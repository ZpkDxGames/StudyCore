"use client";

import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type {
  CreateAssessmentInput,
  CreateAssignmentInput,
  CreateStudySessionInput,
  CreateSubjectInput,
  UpdateAssessmentInput,
  UpdateAssignmentInput,
  UpdateStudySessionInput,
  UpdateSubjectInput,
} from "@/types";
import { AssessmentsDailyView } from "./components/AssessmentsDailyView";
import { AssignmentsDailyView } from "./components/AssignmentsDailyView";
import {
  identifyCalendarFocus,
  resolveCalendarFocusTarget,
  type CalendarSurface,
  type TrackedCalendarFocus,
} from "./components/calendarContinuity";
import { CompactSectionNav } from "./components/CompactSectionNav";
import { ConflictInspectorContent } from "./components/ConflictInspectorContent";
import { isVisibleFocusableElement } from "./components/DailyWorkConfirmDialog";
import { MobileInspectorSheet } from "./components/MobileInspectorSheet";
import { PerformanceAcademicView } from "./components/PerformanceAcademicView";
import { PreviewButton } from "./components/primitives/PreviewButton";
import { PreviewStatusBanner } from "./components/primitives/PreviewStatusBanner";
import { SchedulerSidebar } from "./components/SchedulerSidebar";
import { SchedulerThemeControl } from "./components/SchedulerThemeControl";
import { StudyLogView } from "./components/StudyLogView";
import { SubjectsAcademicView } from "./components/SubjectsAcademicView";
import { WeekClockGrid } from "./components/WeekClockGrid";
import { WeekFocusView } from "./components/WeekFocusView";
import {
  detectConflictsForDay,
  expandScheduleForDate,
  findConflictsForOccurrence,
  getDayTotalScheduledMinutes,
  proposeSafeRescheduleSlot,
} from "./engine/conflicts";
import { computeAssessmentReminders } from "./engine/daily-work";
import { FIXTURE_SEMESTER_START_MONDAY, FIXTURE_TODAY } from "./engine/fixture";
import {
  createInitialSchedulerState,
  schedulerPreviewReducer,
} from "./engine/reducer";
import {
  formatAccessibleDayLabel,
  formatDurationCompact,
  formatInspectorDateChip,
  formatTimeRange24h,
  formatWeekRangeHeading,
  getMondayOfWeek,
  getSemesterWeekNumber,
  getWeekDates,
  parseCivilDateParts,
} from "./engine/time";
import { PT_BR_COPY } from "./i18n/pt-BR";
import "./scheduler-preview.css";
import type {
  AssessmentScheduleMeta,
  CivilDate,
  DailyWorkSection,
  SchedulerPreviewAction,
  SchedulerPreviewState,
  SchedulerTheme,
  SlotProposal,
  TimedOccurrence,
} from "./types";

const TABLET_MEDIA_QUERY = "(min-width: 768px)";
const DESKTOP_MEDIA_QUERY = "(min-width: 1280px)";

type NavSurface =
  | "phone-trigger"
  | "phone-option"
  | "tablet-inline"
  | "desktop-sidebar";

interface TrackedNavFocus {
  readonly surface: NavSurface;
  readonly section: DailyWorkSection;
  readonly element: HTMLElement;
}

const SECTION_HASH: Record<DailyWorkSection, string> = {
  plan: "#planejar",
  assignments: "#atividades",
  assessments: "#avaliacoes",
  subjects: "#disciplinas",
  study: "#estudos",
  performance: "#desempenho",
};

function isDailyWorkSection(value: unknown): value is DailyWorkSection {
  return (
    value === "plan" ||
    value === "assignments" ||
    value === "assessments" ||
    value === "subjects" ||
    value === "study" ||
    value === "performance"
  );
}

function identifyNavFocus(
  target: EventTarget | null,
  activeSection: DailyWorkSection,
): TrackedNavFocus | null {
  if (!(target instanceof HTMLElement)) {
    return null;
  }
  if (target.hasAttribute("data-sc5-compact-nav-trigger")) {
    return {
      surface: "phone-trigger",
      section: activeSection,
      element: target,
    };
  }
  const mobileOption = target.getAttribute("data-sc5-mobile-nav-option");
  if (isDailyWorkSection(mobileOption)) {
    return {
      surface: "phone-option",
      section: mobileOption,
      element: target,
    };
  }
  const tabletButton = target.getAttribute("data-sc5-compact-nav-section");
  if (isDailyWorkSection(tabletButton)) {
    return {
      surface: "tablet-inline",
      section: tabletButton,
      element: target,
    };
  }
  const desktopButton = target.getAttribute("data-sc5-nav-section");
  if (isDailyWorkSection(desktopButton)) {
    return {
      surface: "desktop-sidebar",
      section: desktopButton,
      element: target,
    };
  }
  return null;
}

function parseSectionFromHash(hash: string): DailyWorkSection {
  if (hash === "#atividades") {
    return "assignments";
  }
  if (hash === "#avaliacoes") {
    return "assessments";
  }
  if (hash === "#disciplinas") {
    return "subjects";
  }
  if (hash === "#estudos") {
    return "study";
  }
  if (hash === "#desempenho") {
    return "performance";
  }
  return "plan";
}

function pushSectionHistory(section: DailyWorkSection): void {
  if (typeof window === "undefined") {
    return;
  }
  const targetHash = SECTION_HASH[section];
  try {
    if (window.location.hash !== targetHash) {
      window.history.pushState({ sc5Section: section }, "", targetHash);
    }
  } catch {
    // Ignore restricted history environments without throwing
  }
}

function previewReducer(
  current: SchedulerPreviewState,
  action: SchedulerPreviewAction,
): SchedulerPreviewState {
  return schedulerPreviewReducer(current, action, PT_BR_COPY);
}

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getDesktopSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getServerDesktopSnapshot(): boolean {
  return true;
}

function isDeeplyVisibleFocusable(
  element: HTMLElement | null | undefined,
): element is HTMLElement {
  if (!isVisibleFocusableElement(element)) {
    return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    let ancestor: HTMLElement | null = element.parentElement;
    while (ancestor) {
      const style = window.getComputedStyle(ancestor);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      ancestor = ancestor.parentElement;
    }
  }
  return true;
}

function resolveDeeplyVisibleFocusable(
  candidates: readonly (HTMLElement | null | undefined)[],
): HTMLElement | null {
  for (const candidate of candidates) {
    if (isDeeplyVisibleFocusable(candidate)) {
      return candidate;
    }
  }
  return null;
}

export interface SheetScrollGeometry {
  readonly scrollTop: number;
  readonly scrollHeight: number;
  readonly clientHeight: number;
  readonly sheetTop: number;
  readonly sheetBottom: number;
  readonly headingTop: number;
  readonly headingBottom: number;
  readonly stickyFooterTop: number | null;
}

const SHEET_HEADING_EDGE_PADDING_PX = 16;

/**
 * Computes the minimal sheet-local scrollTop needed to keep a focused inspector
 * heading fully visible inside [data-sc5-sheet-surface] without clipping at the
 * top edge or sitting occluded behind a sticky action footer.
 */
export function computeSheetLocalScrollTop(
  geometry: SheetScrollGeometry,
): number {
  const {
    scrollTop,
    scrollHeight,
    clientHeight,
    sheetTop,
    sheetBottom,
    headingTop,
    headingBottom,
    stickyFooterTop,
  } = geometry;

  const sheetHeight = sheetBottom - sheetTop;
  const headingHeight = headingBottom - headingTop;
  if (sheetHeight <= 0 || headingHeight <= 0) {
    return scrollTop;
  }

  const maxScrollTop =
    scrollHeight > clientHeight && clientHeight > 0
      ? Math.max(0, scrollHeight - clientHeight)
      : Number.POSITIVE_INFINITY;

  const visibleBottom =
    stickyFooterTop !== null &&
    stickyFooterTop > sheetTop &&
    stickyFooterTop < sheetBottom
      ? stickyFooterTop
      : sheetBottom;

  const availableHeight = visibleBottom - sheetTop;
  const edgePadding = Math.min(
    SHEET_HEADING_EDGE_PADDING_PX,
    Math.max(0, Math.floor((availableHeight - headingHeight) / 2)),
  );
  const safeTop = sheetTop + edgePadding;
  const safeBottom = visibleBottom - edgePadding;

  if (headingTop < safeTop) {
    const deltaUp = safeTop - headingTop;
    return Math.max(0, Math.floor(scrollTop - deltaUp));
  }

  if (headingBottom > safeBottom) {
    const neededDown = headingBottom - safeBottom;
    const maxDownWithoutTopClip = Math.max(0, headingTop - safeTop);
    const deltaDown = Math.min(neededDown, maxDownWithoutTopClip);
    return Math.min(maxScrollTop, Math.max(0, Math.ceil(scrollTop + deltaDown)));
  }

  return scrollTop;
}

function scrollHeadingIntoSheetViewport(heading: HTMLElement): void {
  const sheetSurface = heading.closest<HTMLElement>("[data-sc5-sheet-surface]");
  if (!sheetSurface) {
    return;
  }

  const sheetRect = sheetSurface.getBoundingClientRect();
  const headingRect = heading.getBoundingClientRect();
  const stickyFooter = sheetSurface.querySelector<HTMLElement>(
    "[data-sc5-sheet-action-footer]",
  );
  const footerRect = stickyFooter?.getBoundingClientRect() ?? null;
  const stickyFooterTop =
    footerRect && footerRect.height > 0 ? footerRect.top : null;

  const nextScrollTop = computeSheetLocalScrollTop({
    scrollTop: sheetSurface.scrollTop,
    scrollHeight: sheetSurface.scrollHeight,
    clientHeight: sheetSurface.clientHeight,
    sheetTop: sheetRect.top,
    sheetBottom: sheetRect.bottom,
    headingTop: headingRect.top,
    headingBottom: headingRect.bottom,
    stickyFooterTop,
  });

  if (nextScrollTop !== sheetSurface.scrollTop) {
    sheetSurface.scrollTop = nextScrollTop;
  }
}

export interface SchedulerPreviewAppProps {
  /** Optional initial state override for isolated unit/integration tests. */
  readonly defaultFixtureLoaded?: boolean;
  readonly defaultTheme?: SchedulerTheme;
  readonly defaultSection?: DailyWorkSection;
}

export function SchedulerPreviewApp({
  defaultFixtureLoaded = false,
  defaultTheme = "light",
  defaultSection = "plan",
}: SchedulerPreviewAppProps) {
  const copy = PT_BR_COPY;
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getServerDesktopSnapshot,
  );

  const [state, dispatch] = useReducer(
    previewReducer,
    {
      fixtureLoaded: defaultFixtureLoaded,
      theme: defaultTheme,
      activeSection: defaultSection,
    },
    createInitialSchedulerState,
  );

  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sheetTriggerEl, setSheetTriggerEl] = useState<HTMLElement | null>(null);
  const [sheetTriggerKind, setSheetTriggerKind] = useState<
    "header-conflict" | "day-conflict" | "event"
  >("event");
  const [sectionTransitionSeq, setSectionTransitionSeq] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const lastFocusedNavRef = useRef<TrackedNavFocus | null>(null);
  const lastFocusedCalendarRef = useRef<TrackedCalendarFocus | null>(null);
  const calendarStateRef = useRef({
    selectedDate: state.selectedDate,
    viewMode: state.viewMode,
  });

  useEffect(() => {
    calendarStateRef.current = {
      selectedDate: state.selectedDate,
      viewMode: state.viewMode,
    };
  }, [state.selectedDate, state.viewMode]);
  const scheduleMainRef = useRef<HTMLElement | null>(null);
  const confirmButtonRef = useRef<HTMLButtonElement | null>(null);
  const undoButtonRef = useRef<HTMLButtonElement | null>(null);
  const bannerUndoButtonRef = useRef<HTMLButtonElement | null>(null);
  const inspectorHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const pendingRescheduleFocusRafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    // Preserve direct section deep-link hashes (#atividades, #desempenho, etc.) after hydration
    let cancelled = false;
    let initialHashRafId: number | null = null;
    if (defaultSection === "plan" && window.location.hash.length > 1) {
      const initialHashSection = parseSectionFromHash(window.location.hash);
      if (initialHashSection !== "plan") {
        initialHashRafId = window.requestAnimationFrame(() => {
          initialHashRafId = null;
          if (!cancelled) {
            dispatch({ type: "SET_SECTION", section: initialHashSection });
          }
        });
      }
    }

    const handlePopState = (event: PopStateEvent) => {
      const historySection = (event.state as { sc5Section?: unknown } | null)
        ?.sc5Section;
      const nextSection = isDailyWorkSection(historySection)
        ? historySection
        : parseSectionFromHash(window.location.hash);
      setMobileSheetOpen(false);
      setMobileNavOpen(false);
      setSectionTransitionSeq((seq) => seq + 1);
      dispatch({ type: "SET_SECTION", section: nextSection });
    };

    const handleHashChange = () => {
      const nextSection = parseSectionFromHash(window.location.hash);
      setMobileSheetOpen(false);
      setMobileNavOpen(false);
      setSectionTransitionSeq((seq) => seq + 1);
      dispatch({ type: "SET_SECTION", section: nextSection });
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      cancelled = true;
      if (initialHashRafId !== null) {
        window.cancelAnimationFrame(initialHashRafId);
      }
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, [defaultSection]);

  // Preserve keyboard focus across 767/768 and 1279/1280 transitions ONLY when the
  // focused navigation or calendar day/event control becomes hidden (never stealing
  // focus from other visible controls, open dialogs, or ordinary touch/scroll).
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof document === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }

    let pendingNavRafId: number | null = null;
    let pendingCalendarRafId: number | null = null;
    let prevDesktopMatches = window.matchMedia(DESKTOP_MEDIA_QUERY).matches;

    const getCurrentSection = (): DailyWorkSection => {
      const attr = rootRef.current?.getAttribute("data-sc5-active-section");
      return isDailyWorkSection(attr) ? attr : "plan";
    };

    const handleFocusIn = (event: FocusEvent) => {
      const currentSection = getCurrentSection();
      lastFocusedNavRef.current = identifyNavFocus(
        event.target,
        currentSection,
      );
      lastFocusedCalendarRef.current = identifyCalendarFocus(
        event.target,
        calendarStateRef.current.selectedDate,
      );
    };

    const handlePointerDown = (event: PointerEvent | MouseEvent | TouchEvent) => {
      const rawTarget = event.target;
      const buttonTarget =
        rawTarget instanceof Element ? rawTarget.closest("button") : null;
      const candidate = buttonTarget ?? rawTarget;
      if (!identifyNavFocus(candidate, getCurrentSection())) {
        lastFocusedNavRef.current = null;
      }
      if (
        !identifyCalendarFocus(candidate, calendarStateRef.current.selectedDate)
      ) {
        lastFocusedCalendarRef.current = null;
      }
    };

    const syncForBreakpoint = (override?: {
      readonly tablet?: boolean;
      readonly desktop?: boolean;
    }) => {
      const root = rootRef.current;
      if (!root) {
        return;
      }

      const isDesktopNow =
        override?.desktop ?? window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
      const isTabletNow =
        !isDesktopNow &&
        (override?.tablet ?? window.matchMedia(TABLET_MEDIA_QUERY).matches);
      const isPhoneNow = !isDesktopNow && !isTabletNow;
      const wasDesktopBefore = prevDesktopMatches;
      prevDesktopMatches = isDesktopNow;

      if (!isPhoneNow) {
        setMobileNavOpen(false);
      }

      const currentSection = getCurrentSection();
      const activeEl = document.activeElement;

      // 1. Navigation focus continuity (767/768 and 1279/1280)
      const liveNav = identifyNavFocus(activeEl, currentSection);
      const trackedNav = liveNav ?? lastFocusedNavRef.current;

      if (trackedNav) {
        // Never steal focus when another connected, non-body element holds focus
        if (
          activeEl &&
          activeEl !== document.body &&
          activeEl !== document.documentElement &&
          activeEl !== trackedNav.element
        ) {
          lastFocusedNavRef.current = null;
        } else {
          const isNavSurfaceStillVisible =
            (isPhoneNow &&
              (trackedNav.surface === "phone-trigger" ||
                trackedNav.surface === "phone-option")) ||
            (isTabletNow && trackedNav.surface === "tablet-inline") ||
            (isDesktopNow && trackedNav.surface === "desktop-sidebar");

          if (!isNavSurfaceStillVisible) {
            const targetSection =
              trackedNav.surface === "phone-trigger"
                ? currentSection
                : trackedNav.section;
            const targetSelector = isDesktopNow
              ? `[data-sc5-nav-section="${targetSection}"]`
              : isTabletNow
                ? `[data-sc5-compact-nav-section="${targetSection}"]`
                : "[data-sc5-compact-nav-trigger]";

            const targetEl =
              root.querySelector<HTMLButtonElement>(targetSelector);
            if (targetEl) {
              const applyNavFocus = () => {
                const nowActive = document.activeElement;
                if (
                  nowActive &&
                  nowActive !== document.body &&
                  nowActive !== document.documentElement &&
                  nowActive !== trackedNav.element &&
                  nowActive !== targetEl
                ) {
                  return;
                }
                targetEl.focus({ preventScroll: true });
                lastFocusedNavRef.current = identifyNavFocus(
                  targetEl,
                  getCurrentSection(),
                );
              };

              applyNavFocus();
              if (pendingNavRafId !== null) {
                window.cancelAnimationFrame(pendingNavRafId);
              }
              pendingNavRafId = window.requestAnimationFrame(() => {
                pendingNavRafId = null;
                applyNavFocus();
              });
            }
          }
        }
      }

      // 2. Planejar calendar focus continuity & compact return clamp (1279/1280)
      if (
        currentSection !== "plan" ||
        calendarStateRef.current.viewMode !== "week"
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }

      // If crossing desktop -> compact while outer page was scrolled far down, clamp
      // cleanly so the compact selected day isn't stranded above the viewport (never jumps at scrollY=0).
      if (wasDesktopBefore && !isDesktopNow && window.scrollY > 0) {
        const compactFocusBody = root.querySelector<HTMLElement>(
          "[data-sc5-compact-agenda-shell] [data-sc5-focus-day-body]",
        );
        const bodyRect = compactFocusBody?.getBoundingClientRect();
        if (bodyRect && bodyRect.height > 0 && bodyRect.bottom < 0) {
          const clampedTop = Math.max(0, Math.floor(window.scrollY + bodyRect.top - 16));
          window.scrollTo({ top: clampedTop, behavior: "instant" });
        }
      }

      const selectedDateNow = calendarStateRef.current.selectedDate;
      const liveCalendar = identifyCalendarFocus(activeEl, selectedDateNow);
      const trackedCalendar = liveCalendar ?? lastFocusedCalendarRef.current;

      if (!trackedCalendar) {
        return;
      }

      if (
        activeEl &&
        activeEl !== document.body &&
        activeEl !== document.documentElement &&
        activeEl !== trackedCalendar.element
      ) {
        lastFocusedCalendarRef.current = null;
        return;
      }

      const targetSurface: CalendarSurface = isDesktopNow
        ? "desktop-grid"
        : "compact-agenda";
      if (trackedCalendar.surface === targetSurface) {
        return;
      }

      let appliedTargetEl: HTMLElement | null = null;

      const applyCalendarFocus = () => {
        if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
          return;
        }
        const liveSelectedDate = calendarStateRef.current.selectedDate;
        const targetEl = resolveCalendarFocusTarget(
          root,
          trackedCalendar,
          targetSurface,
          liveSelectedDate,
        );
        if (!targetEl) {
          return;
        }
        const nowActive = document.activeElement;
        if (
          nowActive &&
          nowActive !== document.body &&
          nowActive !== document.documentElement &&
          nowActive !== trackedCalendar.element &&
          nowActive !== appliedTargetEl &&
          nowActive !== targetEl
        ) {
          return;
        }
        appliedTargetEl = targetEl;
        targetEl.focus({ preventScroll: true });
        lastFocusedCalendarRef.current = identifyCalendarFocus(
          targetEl,
          liveSelectedDate,
        );
      };

      applyCalendarFocus();
      if (pendingCalendarRafId !== null) {
        window.cancelAnimationFrame(pendingCalendarRafId);
      }
      pendingCalendarRafId = window.requestAnimationFrame(() => {
        pendingCalendarRafId = null;
        applyCalendarFocus();
      });
    };

    const handleTabletChange = (event: MediaQueryListEvent) => {
      syncForBreakpoint({ tablet: event.matches });
    };
    const handleDesktopChange = (event: MediaQueryListEvent) => {
      syncForBreakpoint({ desktop: event.matches });
    };
    const handleWindowResize = () => {
      syncForBreakpoint();
    };

    const tabletMql = window.matchMedia(TABLET_MEDIA_QUERY);
    const desktopMql = window.matchMedia(DESKTOP_MEDIA_QUERY);

    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, {
      passive: true,
    });
    tabletMql.addEventListener("change", handleTabletChange);
    desktopMql.addEventListener("change", handleDesktopChange);
    window.addEventListener("resize", handleWindowResize, { passive: true });

    return () => {
      if (pendingNavRafId !== null) {
        window.cancelAnimationFrame(pendingNavRafId);
      }
      if (pendingCalendarRafId !== null) {
        window.cancelAnimationFrame(pendingCalendarRafId);
      }
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      tabletMql.removeEventListener("change", handleTabletChange);
      desktopMql.removeEventListener("change", handleDesktopChange);
      window.removeEventListener("resize", handleWindowResize);
    };
  }, []);

  const weekDates = useMemo(
    () => getWeekDates(state.selectedDate),
    [state.selectedDate],
  );
  const weekMonday = weekDates[0] ?? getMondayOfWeek(state.selectedDate);
  const weekHeading = useMemo(
    () => formatWeekRangeHeading(weekDates, copy),
    [weekDates, copy],
  );
  const semesterWeekNumber = useMemo(
    () => getSemesterWeekNumber(weekMonday, FIXTURE_SEMESTER_START_MONDAY),
    [weekMonday],
  );
  const yearLabel = parseCivilDateParts(weekMonday).year;
  const selectedDayLabel = useMemo(
    () => formatAccessibleDayLabel(state.selectedDate, copy),
    [state.selectedDate, copy],
  );

  const weekSummary = useMemo(() => {
    let totalMinutes = 0;
    let totalConflicts = 0;
    let firstConflict: {
      readonly date: CivilDate;
      readonly occurrenceId: string;
      readonly overlapStartMinutes: number;
      readonly overlapEndMinutes: number;
    } | null = null;

    for (const date of weekDates) {
      const daySchedule = expandScheduleForDate(state.items, date);
      totalMinutes += getDayTotalScheduledMinutes(daySchedule.timed);
      const conflicts = detectConflictsForDay(daySchedule.timed);
      totalConflicts += conflicts.length;
      if (!firstConflict && conflicts[0]) {
        const conflict = conflicts[0];
        firstConflict = {
          date,
          occurrenceId: conflict.fixedOccurrenceId ?? conflict.firstOccurrenceId,
          overlapStartMinutes: conflict.overlapStartMinutes,
          overlapEndMinutes: conflict.overlapEndMinutes,
        };
      }
    }

    return { totalMinutes, totalConflicts, firstConflict };
  }, [weekDates, state.items]);

  const selectedDaySchedule = useMemo(
    () => expandScheduleForDate(state.items, state.selectedDate),
    [state.items, state.selectedDate],
  );

  const selectedDayConflicts = useMemo(
    () => detectConflictsForDay(selectedDaySchedule.timed),
    [selectedDaySchedule.timed],
  );

  const selectedOccurrence: TimedOccurrence | null = useMemo(() => {
    if (!state.selectedOccurrenceId) {
      return null;
    }
    return (
      selectedDaySchedule.timed.find(
        (occ) => occ.occurrenceId === state.selectedOccurrenceId,
      ) ?? null
    );
  }, [selectedDaySchedule.timed, state.selectedOccurrenceId]);

  const occurrenceConflict = useMemo(() => {
    if (!selectedOccurrence) {
      return null;
    }
    return (
      findConflictsForOccurrence(
        selectedOccurrence.occurrenceId,
        selectedDayConflicts,
      )[0] ?? null
    );
  }, [selectedOccurrence, selectedDayConflicts]);

  const conflictCounterpart: TimedOccurrence | null = useMemo(() => {
    if (!occurrenceConflict || !selectedOccurrence) {
      return null;
    }
    const otherId =
      occurrenceConflict.firstOccurrenceId === selectedOccurrence.occurrenceId
        ? occurrenceConflict.secondOccurrenceId
        : occurrenceConflict.firstOccurrenceId;
    return (
      selectedDaySchedule.timed.find((occ) => occ.occurrenceId === otherId) ??
      null
    );
  }, [occurrenceConflict, selectedOccurrence, selectedDaySchedule.timed]);

  const activeProposal: SlotProposal | null = useMemo(() => {
    if (!occurrenceConflict) {
      return null;
    }
    return proposeSafeRescheduleSlot(
      occurrenceConflict,
      selectedDaySchedule.timed,
    );
  }, [occurrenceConflict, selectedDaySchedule.timed]);

  const handleSelectDate = useCallback((date: CivilDate) => {
    dispatch({ type: "SELECT_DATE", date });
  }, []);

  const cancelPendingRescheduleFocus = useCallback(() => {
    if (
      pendingRescheduleFocusRafRef.current !== null &&
      typeof window !== "undefined"
    ) {
      window.cancelAnimationFrame(pendingRescheduleFocusRafRef.current);
      pendingRescheduleFocusRafRef.current = null;
    }
  }, []);

  useEffect(() => cancelPendingRescheduleFocus, [cancelPendingRescheduleFocus]);

  const handleMobileSheetOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        cancelPendingRescheduleFocus();
      }
      setMobileSheetOpen(nextOpen);
    },
    [cancelPendingRescheduleFocus],
  );

  const handleSelectOccurrence = useCallback(
    (occurrence: TimedOccurrence, triggerEl: HTMLButtonElement | null) => {
      dispatch({
        type: "SELECT_OCCURRENCE",
        occurrenceId: occurrence.occurrenceId,
        date: occurrence.date,
      });
      if (!isDesktop) {
        setSheetTriggerEl(triggerEl);
        setSheetTriggerKind(
          triggerEl?.hasAttribute("data-sc5-conflict-trigger")
            ? "day-conflict"
            : "event",
        );
        setMobileSheetOpen(true);
      }
    },
    [isDesktop],
  );

  const handleJumpToWeekConflict = useCallback(
    (triggerEl: HTMLButtonElement | null) => {
      const target = weekSummary.firstConflict;
      if (!target) {
        return;
      }
      dispatch({
        type: "SELECT_OCCURRENCE",
        occurrenceId: target.occurrenceId,
        date: target.date,
      });
      if (!isDesktop) {
        setSheetTriggerEl(triggerEl);
        setSheetTriggerKind("header-conflict");
        setMobileSheetOpen(true);
      } else if (typeof window !== "undefined") {
        cancelPendingRescheduleFocus();
        pendingRescheduleFocusRafRef.current = window.requestAnimationFrame(
          () => {
            pendingRescheduleFocusRafRef.current = null;
            if (confirmButtonRef.current?.isConnected) {
              confirmButtonRef.current.focus();
            }
          },
        );
      }
    },
    [weekSummary.firstConflict, isDesktop, cancelPendingRescheduleFocus],
  );

  const handleConfirmReschedule = useCallback(
    (proposal: SlotProposal) => {
      dispatch({
        type: "CONFIRM_RESCHEDULE",
        itemId: proposal.targetItemId,
        proposedStartMinutes: proposal.proposedStartMinutes,
        proposedEndMinutes: proposal.proposedEndMinutes,
      });
      if (typeof window !== "undefined") {
        cancelPendingRescheduleFocus();
        pendingRescheduleFocusRafRef.current = window.requestAnimationFrame(
          () => {
            pendingRescheduleFocusRafRef.current = null;
            const target = resolveDeeplyVisibleFocusable([
              undoButtonRef.current,
              bannerUndoButtonRef.current,
              scheduleMainRef.current,
            ]);
            target?.focus({ preventScroll: true });
          },
        );
      }
    },
    [cancelPendingRescheduleFocus],
  );

  const handleUndoReschedule = useCallback(() => {
    dispatch({ type: "UNDO_RESCHEDULE" });
    if (typeof window !== "undefined") {
      cancelPendingRescheduleFocus();
      pendingRescheduleFocusRafRef.current = window.requestAnimationFrame(() => {
        pendingRescheduleFocusRafRef.current = null;
        const schedule = scheduleMainRef.current;
        const target = resolveDeeplyVisibleFocusable([
          confirmButtonRef.current,
          schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-header-conflict-action]",
          ),
          schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-conflict-trigger]",
          ),
          schedule,
        ]);
        target?.focus({ preventScroll: true });
      });
    }
  }, [cancelPendingRescheduleFocus]);

  const handleSelectMovedEvent = useCallback(() => {
    const moved = state.lastReschedule;
    if (!moved) {
      return;
    }
    dispatch({
      type: "SELECT_OCCURRENCE",
      occurrenceId: moved.occurrenceId,
      date: moved.date,
    });
    if (typeof window !== "undefined") {
      cancelPendingRescheduleFocus();
      pendingRescheduleFocusRafRef.current = window.requestAnimationFrame(() => {
        pendingRescheduleFocusRafRef.current = null;
        const target = resolveDeeplyVisibleFocusable([
          inspectorHeadingRef.current,
          bannerUndoButtonRef.current,
          scheduleMainRef.current,
        ]);
        if (target && target === inspectorHeadingRef.current) {
          scrollHeadingIntoSheetViewport(target);
        }
        target?.focus({ preventScroll: true });
      });
    }
  }, [cancelPendingRescheduleFocus, state.lastReschedule]);

  const handleCloseDesktopInspector = useCallback(() => {
    dispatch({ type: "CLEAR_SELECTED_OCCURRENCE" });
    if (typeof window !== "undefined") {
      cancelPendingRescheduleFocus();
      pendingRescheduleFocusRafRef.current = window.requestAnimationFrame(() => {
        pendingRescheduleFocusRafRef.current = null;
        const active =
          typeof document !== "undefined" ? document.activeElement : null;
        const focusOrphaned =
          active === null ||
          active === document.body ||
          active === document.documentElement ||
          !active.isConnected;
        if (!focusOrphaned) {
          return;
        }
        const schedule = scheduleMainRef.current;
        const target = resolveDeeplyVisibleFocusable([
          bannerUndoButtonRef.current,
          schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-header-conflict-action]",
          ),
          schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-conflict-trigger]",
          ),
          schedule,
        ]);
        target?.focus({ preventScroll: true });
      });
    }
  }, [cancelPendingRescheduleFocus]);

  const handleFocusSchedule = useCallback(() => {
    scheduleMainRef.current?.focus({ preventScroll: true });
  }, []);

  const handleSectionChange = useCallback((section: DailyWorkSection) => {
    setMobileSheetOpen(false);
    setMobileNavOpen(false);
    setSectionTransitionSeq((seq) => seq + 1);
    dispatch({ type: "SET_SECTION", section });
    pushSectionHistory(section);
  }, []);

  const handleJumpToScheduleDate = useCallback(
    (date: CivilDate, occurrenceId: string | null = null) => {
      setMobileSheetOpen(false);
      setMobileNavOpen(false);
      setSectionTransitionSeq((seq) => seq + 1);
      dispatch({ type: "JUMP_TO_SCHEDULE_DATE", date, occurrenceId });
      pushSectionHistory("plan");
      if (typeof window !== "undefined") {
        window.requestAnimationFrame(() => {
          scheduleMainRef.current?.focus({ preventScroll: true });
        });
      }
    },
    [],
  );

  const handleAddAssignment = useCallback(
    (id: string, input: CreateAssignmentInput) => {
      dispatch({ type: "ADD_ASSIGNMENT", id, input });
    },
    [],
  );

  const handleUpdateAssignment = useCallback(
    (id: string, input: UpdateAssignmentInput) => {
      dispatch({ type: "UPDATE_ASSIGNMENT", id, input });
    },
    [],
  );

  const handleToggleAssignmentStatus = useCallback((id: string) => {
    dispatch({ type: "TOGGLE_ASSIGNMENT_STATUS", id });
  }, []);

  const handleDeleteAssignment = useCallback((id: string) => {
    dispatch({ type: "DELETE_ASSIGNMENT", id });
  }, []);

  const handleAddAssessment = useCallback(
    (
      id: string,
      input: CreateAssessmentInput,
      scheduleMeta?: AssessmentScheduleMeta | null,
    ) => {
      dispatch({ type: "ADD_ASSESSMENT", id, input, scheduleMeta });
    },
    [],
  );

  const handleUpdateAssessment = useCallback(
    (
      id: string,
      input: UpdateAssessmentInput,
      scheduleMeta?: AssessmentScheduleMeta | null,
    ) => {
      dispatch({ type: "UPDATE_ASSESSMENT", id, input, scheduleMeta });
    },
    [],
  );

  const handleDeleteAssessment = useCallback((id: string) => {
    dispatch({ type: "DELETE_ASSESSMENT", id });
  }, []);

  const handleAddSubject = useCallback(
    (id: string, input: CreateSubjectInput) => {
      dispatch({ type: "ADD_SUBJECT", id, input });
    },
    [],
  );

  const handleUpdateSubject = useCallback(
    (id: string, input: UpdateSubjectInput) => {
      dispatch({ type: "UPDATE_SUBJECT", id, input });
    },
    [],
  );

  const handleToggleArchiveSubject = useCallback((id: string) => {
    dispatch({ type: "TOGGLE_SUBJECT_ARCHIVE", id });
  }, []);

  const handleDeleteSubject = useCallback((id: string) => {
    dispatch({ type: "DELETE_SUBJECT", id });
  }, []);

  const handleAddStudySession = useCallback(
    (id: string, input: CreateStudySessionInput) => {
      dispatch({ type: "ADD_STUDY_SESSION", id, input });
    },
    [],
  );

  const handleUpdateStudySession = useCallback(
    (id: string, input: UpdateStudySessionInput) => {
      dispatch({ type: "UPDATE_STUDY_SESSION", id, input });
    },
    [],
  );

  const handleDeleteStudySession = useCallback((id: string) => {
    dispatch({ type: "DELETE_STUDY_SESSION", id });
  }, []);

  const handleLoadGradedSample = useCallback(() => {
    dispatch({ type: "LOAD_GRADED_PERFORMANCE_SAMPLE" });
  }, []);

  const pendingAssignmentsCount = useMemo(
    () =>
      state.assignments.filter((assignment) => assignment.status === "pending")
        .length,
    [state.assignments],
  );

  const upcomingRemindersCount = useMemo(
    () =>
      computeAssessmentReminders(
        state.assessments,
        state.subjects,
        state.assessmentScheduleMeta,
        FIXTURE_TODAY,
      ).length,
    [state.assessments, state.subjects, state.assessmentScheduleMeta],
  );

  const activeSubjectsCount = useMemo(
    () =>
      state.subjects.filter((subject) => subject.status === "active").length,
    [state.subjects],
  );

  const effectiveSheetOpen =
    state.activeSection === "plan" && !isDesktop && mobileSheetOpen;

  const baseInspectorProps = {
    copy,
    fixtureLoaded: state.fixtureLoaded,
    selectedDate: state.selectedDate,
    dayTimedCount: selectedDaySchedule.timed.length,
    selectedOccurrence,
    occurrenceConflict,
    conflictCounterpart,
    proposal: activeProposal,
    lastReschedule: state.lastReschedule,
    onLoadFixture: () => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" }),
    onConfirmReschedule: handleConfirmReschedule,
    onUndoReschedule: handleUndoReschedule,
  };

  return (
    <div
      ref={rootRef}
      className="sc5-root min-h-screen w-full overflow-x-clip"
      data-sc5-theme={state.theme}
      data-sc5-active-section={state.activeSection}
    >
      {/* Skip link */}
      <a
        href="#sc5-main-schedule"
        className="sc5-focus-ring sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[var(--sc5-accent)] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-[var(--sc5-accent-ink)]"
      >
        {copy.controls.skipToSchedule}
      </a>

      {/* Polite status live region for schedule changes, navigation, move, and undo */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-sc5-live-seq={state.announcementSequence}
        className="sr-only"
      >
        {state.liveAnnouncement}
      </div>

      <div className="mx-auto flex min-h-screen w-full max-w-[1680px] flex-col gap-3 p-3 sm:gap-4 sm:p-4 xl:flex-row xl:gap-4 xl:p-4 min-[1400px]:gap-5 min-[1400px]:p-5">
        {/* Desktop Study A floating inset sidebar (CSS-driven responsive visibility at >=1280px) */}
        <SchedulerSidebar
          copy={copy}
          theme={state.theme}
          fixtureLoaded={state.fixtureLoaded}
          hasUndoableMove={state.lastReschedule !== null}
          canResetFixture={state.fixtureLoaded}
          resetLabel={copy.controls.resetDailyWorkFixture}
          activeSection={state.activeSection}
          pendingAssignmentsCount={pendingAssignmentsCount}
          upcomingRemindersCount={upcomingRemindersCount}
          activeSubjectsCount={activeSubjectsCount}
          desktopBreakpoint="xl"
          onThemeChange={(theme) => dispatch({ type: "SET_THEME", theme })}
          onLoadFixture={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
          onResetFixture={() => dispatch({ type: "RESET_FIXTURE" })}
          onClearFixture={() => {
            setMobileSheetOpen(false);
            dispatch({ type: "CLEAR_FIXTURE" });
          }}
          onFocusSchedule={handleFocusSchedule}
          onSectionChange={handleSectionChange}
        />

        {/* Primary workspace column */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 sm:gap-4">
          {/* Compact mobile/tablet/intermediate banner landmark (<1280px) — CSS-hidden on xl+ to avoid duplicate visible landmarks */}
          <header
            data-sc5-compact-bar
            className="sc5-chrome relative z-30 flex flex-col gap-2.5 rounded-2xl px-3 py-2.5 xl:hidden"
          >
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Link
                    href="/"
                    aria-label={copy.brand.backToLegacy}
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </Link>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold tracking-tight text-[var(--sc5-text)]">
                      {copy.brand.name}
                    </p>
                    <p className="truncate text-[10px] font-semibold tracking-[0.06em] text-[var(--sc5-text-muted)]">
                      {copy.brand.subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:hidden">
                  {state.fixtureLoaded ? (
                    <>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: "RESET_FIXTURE" })}
                        aria-label={copy.controls.resetDailyWorkFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          dispatch({ type: "CLEAR_FIXTURE" });
                        }}
                        aria-label={copy.controls.clearFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                      className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--sc5-accent)] px-3 text-xs font-semibold text-[var(--sc5-accent-ink)]"
                    >
                      <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Fictícios</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="w-full sm:w-auto sm:min-w-[236px]">
                  <SchedulerThemeControl
                    copy={copy}
                    theme={state.theme}
                    variant="compact"
                    onThemeChange={(theme) => dispatch({ type: "SET_THEME", theme })}
                  />
                </div>

                <div className="hidden items-center gap-1.5 sm:flex">
                  {state.fixtureLoaded ? (
                    <>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: "RESET_FIXTURE" })}
                        aria-label={copy.controls.resetDailyWorkFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileSheetOpen(false);
                          dispatch({ type: "CLEAR_FIXTURE" });
                        }}
                        aria-label={copy.controls.clearFixture}
                        className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                      className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--sc5-accent)] px-3 text-xs font-semibold text-[var(--sc5-accent-ink)]"
                    >
                      <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Fictícios</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <CompactSectionNav
              copy={copy}
              fixtureLoaded={state.fixtureLoaded}
              activeSection={state.activeSection}
              pendingAssignmentsCount={pendingAssignmentsCount}
              upcomingRemindersCount={upcomingRemindersCount}
              activeSubjectsCount={activeSubjectsCount}
              open={mobileNavOpen}
              onOpenChange={setMobileNavOpen}
              onSelectSection={handleSectionChange}
              onFocusMainContent={handleFocusSchedule}
            />
          </header>

          <main
            id="sc5-main-schedule"
            ref={scheduleMainRef}
            tabIndex={-1}
            className="flex min-w-0 flex-1 flex-col gap-3 focus:outline-none sm:gap-4"
          >
            <div
              key={sectionTransitionSeq}
              className={
                sectionTransitionSeq > 0
                  ? "sc5-section-enter flex min-w-0 flex-1 flex-col gap-3 sm:gap-4"
                  : "flex min-w-0 flex-1 flex-col gap-3 sm:gap-4"
              }
            >
            {state.activeSection === "plan" ? (
              <>
                {/* Section header inside <main> (avoids duplicate top-level banner with compact <header>) */}
                <header className="flex flex-col gap-3 px-0.5 pt-0.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                    {state.viewMode === "day" ? (
                      copy.brand.breadcrumbDay
                    ) : (
                      <>
                        <span className="hidden xl:inline">
                          {copy.brand.breadcrumbWeek}
                        </span>
                        <span className="xl:hidden">
                          {copy.brand.breadcrumbDay}
                        </span>
                      </>
                    )}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                    <Database className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]" aria-hidden="true" />
                    <span>{copy.grid.demoBannerBadge}</span>
                  </span>
                </div>

                <h1
                  data-sc5-calendar-heading
                  tabIndex={-1}
                  className="sc5-focus-ring mt-1.5 rounded-md text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl"
                >
                  {weekHeading}
                </h1>

                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[var(--sc5-text-muted)]">
                  <span className="font-semibold text-[var(--sc5-text-secondary)]">
                    {copy.grid.selectedDayPrefix}: {selectedDayLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {yearLabel}
                    {semesterWeekNumber !== null
                      ? ` · Semana ${semesterWeekNumber} do semestre`
                      : " · Fora do período letivo"}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{copy.grid.timezoneLabel}</span>
                </p>
              </div>

              {/* Grouped date and view controls (only real functional controls) */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Navegação de semana"
                  className="sc5-control-group inline-flex items-center rounded-full p-1"
                >
                  <button
                    type="button"
                    aria-label={copy.controls.prevWeek}
                    onClick={() =>
                      dispatch({ type: "NAVIGATE_WEEK", deltaWeeks: -1 })
                    }
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: "JUMP_TO_TODAY" })}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full px-3.5 text-xs font-semibold text-[var(--sc5-text)] transition-colors hover:bg-[var(--sc5-surface-subtle)] xl:min-h-9"
                  >
                    {copy.controls.today}
                  </button>
                  <button
                    type="button"
                    aria-label={copy.controls.nextWeek}
                    onClick={() =>
                      dispatch({ type: "NAVIGATE_WEEK", deltaWeeks: 1 })
                    }
                    className="sc5-focus-ring sc5-press inline-flex h-11 w-11 items-center justify-center rounded-full text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)] xl:h-9 xl:w-9"
                  >
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div
                  role="group"
                  aria-label="Modo de visualização"
                  className="sc5-control-group hidden items-center rounded-full p-1 xl:inline-flex"
                >
                  <button
                    type="button"
                    aria-pressed={state.viewMode === "day"}
                    onClick={() =>
                      dispatch({ type: "SET_VIEW_MODE", viewMode: "day" })
                    }
                    className={`sc5-focus-ring sc5-press inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      state.viewMode === "day"
                        ? "sc5-raised-pill bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                        : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                    }`}
                  >
                    {copy.controls.viewDay}
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.viewMode === "week"}
                    onClick={() =>
                      dispatch({ type: "SET_VIEW_MODE", viewMode: "week" })
                    }
                    className={`sc5-focus-ring sc5-press inline-flex min-h-9 items-center justify-center rounded-full px-3.5 text-xs font-semibold transition-colors ${
                      state.viewMode === "week"
                        ? "sc5-raised-pill bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)]"
                        : "text-[var(--sc5-text-muted)] hover:text-[var(--sc5-text)]"
                    }`}
                  >
                    {copy.controls.viewWeek}
                  </button>
                </div>
              </div>
            </div>

            {/* Single stable operational status & confirmation slot (prevents vertical layout shift on move/undo) */}
            {!state.fixtureLoaded ? (
              <PreviewStatusBanner tone="neutral" statusAttr="empty">
                <p className="text-xs font-medium text-[var(--sc5-text-secondary)]">
                  {copy.storage.fictionalCaption}
                </p>
                <PreviewButton
                  variant="primary"
                  size="sm"
                  onClick={() => dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })}
                >
                  <Database className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{copy.controls.loadFixture}</span>
                </PreviewButton>
              </PreviewStatusBanner>
            ) : weekSummary.totalConflicts > 0 && weekSummary.firstConflict ? (
              <PreviewStatusBanner tone="conflict" statusAttr="conflict">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-conflict-heading)]">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {weekSummary.totalConflicts === 1
                        ? copy.grid.conflictSingular
                        : `${weekSummary.totalConflicts} ${copy.grid.conflictPlural}`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--sc5-conflict-ink)] opacity-60">
                    ·
                  </span>
                  <span className="font-medium tabular-nums text-[var(--sc5-conflict-ink)]">
                    {formatInspectorDateChip(weekSummary.firstConflict.date, copy)} ·{" "}
                    {formatTimeRange24h(
                      weekSummary.firstConflict.overlapStartMinutes,
                      weekSummary.firstConflict.overlapEndMinutes,
                    )}
                  </span>
                  <span aria-hidden="true" className="hidden text-[var(--sc5-conflict-ink)] opacity-60 sm:inline">
                    ·
                  </span>
                  <span className="hidden items-center gap-1 font-medium tabular-nums text-[var(--sc5-conflict-ink)] sm:inline-flex">
                    <Clock className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                    <span>
                      {formatDurationCompact(weekSummary.totalMinutes)}{" "}
                      {copy.grid.weekPlannedHoursSuffix}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {state.lastReschedule && !effectiveSheetOpen ? (
                    <PreviewButton
                      ref={bannerUndoButtonRef}
                      variant="secondary"
                      size="sm"
                      data-sc5-undo-action="banner"
                      onClick={handleUndoReschedule}
                      className="bg-[var(--sc5-surface)] hover:bg-[var(--sc5-surface-subtle)]"
                    >
                      <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{copy.inspector.undoMoveAction}</span>
                    </PreviewButton>
                  ) : null}
                  <PreviewButton
                    variant="primary"
                    size="sm"
                    data-sc5-header-conflict-action=""
                    onClick={(event) => handleJumpToWeekConflict(event.currentTarget)}
                  >
                    <span>{copy.grid.jumpToConflictAction}</span>
                  </PreviewButton>
                </div>
              </PreviewStatusBanner>
            ) : state.lastReschedule ? (
              <PreviewStatusBanner
                tone="resolved"
                role="region"
                ariaLabel="Confirmação de reagendamento"
                statusAttr="clear"
                animated
              >
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-resolved-heading)]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{copy.inspector.conflictResolvedHeading}</span>
                  </span>
                  <span aria-hidden="true" className="text-[var(--sc5-resolved-ink)] opacity-60">
                    ·
                  </span>
                  <span className="font-medium text-[var(--sc5-resolved-ink)]">
                    {copy.grid.weekZeroConflictsStatus}
                  </span>
                  <span aria-hidden="true" className="text-[var(--sc5-resolved-ink)] opacity-60">
                    ·
                  </span>
                  <span className="font-medium text-[var(--sc5-resolved-ink)]">
                    {copy.inspector.newTimePrefix}{" "}
                    <strong>{state.lastReschedule.title}</strong>:{" "}
                    <span className="font-semibold tabular-nums">
                      {formatTimeRange24h(
                        state.lastReschedule.newStartMinutes,
                        state.lastReschedule.newEndMinutes,
                      )}
                    </span>
                  </span>
                </div>
                {!effectiveSheetOpen ? (
                  <PreviewButton
                    ref={bannerUndoButtonRef}
                    variant="resolved"
                    size="sm"
                    data-sc5-undo-action="banner"
                    onClick={handleUndoReschedule}
                  >
                    <Undo2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{copy.inspector.undoMoveAction}</span>
                  </PreviewButton>
                ) : null}
              </PreviewStatusBanner>
            ) : (
              <PreviewStatusBanner
                tone="neutral"
                statusAttr="clear"
                className="text-xs"
              >
                <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--sc5-resolved-heading)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{copy.grid.weekZeroConflictsStatus}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-[var(--sc5-text-secondary)]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--sc5-text-muted)]" aria-hidden="true" />
                  <span>
                    {formatDurationCompact(weekSummary.totalMinutes)}{" "}
                    {copy.grid.weekPlannedHoursSuffix}
                  </span>
                </span>
              </PreviewStatusBanner>
            )}
          </header>

          {/* Main schedule area + persistent desktop right inspector (CSS-driven responsive shells at >=1280px) */}
          <div className="flex min-w-0 flex-1 items-start gap-4 min-[1400px]:gap-5">
            {state.viewMode === "week" ? (
              <>
                <div
                  data-sc5-desktop-week-shell
                  className="hidden min-w-0 flex-1 xl:flex"
                >
                  <WeekClockGrid
                    copy={copy}
                    fixtureLoaded={state.fixtureLoaded}
                    weekDates={weekDates}
                    items={state.items}
                    selectedDate={state.selectedDate}
                    selectedOccurrenceId={state.selectedOccurrenceId}
                    highlightedItemId={state.highlightedItemId}
                    highlightKind={state.highlightKind}
                    highlightSequence={state.highlightSequence}
                    navDirection={state.navDirection}
                    navSequence={state.navSequence}
                    isVisible={isDesktop && state.viewMode === "week"}
                    onSelectDate={handleSelectDate}
                    onSelectOccurrence={handleSelectOccurrence}
                    onLoadFixture={() =>
                      dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                    }
                  />
                </div>
                <div
                  data-sc5-compact-agenda-shell
                  className="flex min-w-0 flex-1 xl:hidden"
                >
                  <WeekFocusView
                    copy={copy}
                    fixtureLoaded={state.fixtureLoaded}
                    weekDates={weekDates}
                    items={state.items}
                    selectedDate={state.selectedDate}
                    selectedOccurrenceId={state.selectedOccurrenceId}
                    highlightedItemId={state.highlightedItemId}
                    highlightKind={state.highlightKind}
                    highlightSequence={state.highlightSequence}
                    navDirection={state.navDirection}
                    navSequence={state.navSequence}
                    onSelectDate={handleSelectDate}
                    onInspectOccurrence={handleSelectOccurrence}
                    onQuickMoveProposal={handleConfirmReschedule}
                    onLoadFixture={() =>
                      dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                    }
                  />
                </div>
              </>
            ) : (
              <div className="flex min-w-0 flex-1">
                <WeekFocusView
                  copy={copy}
                  fixtureLoaded={state.fixtureLoaded}
                  weekDates={weekDates}
                  items={state.items}
                  selectedDate={state.selectedDate}
                  selectedOccurrenceId={state.selectedOccurrenceId}
                  highlightedItemId={state.highlightedItemId}
                  highlightKind={state.highlightKind}
                  highlightSequence={state.highlightSequence}
                  navDirection={state.navDirection}
                  navSequence={state.navSequence}
                  onSelectDate={handleSelectDate}
                  onInspectOccurrence={handleSelectOccurrence}
                  onQuickMoveProposal={handleConfirmReschedule}
                  onLoadFixture={() =>
                    dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                  }
                />
              </div>
            )}

            {/* Desktop Study A persistent right inspector (CSS-hidden below xl so SSR/hydration match; 324px at 1440+) */}
            <aside
              aria-label="Detalhes do compromisso e resolução de conflitos"
              className="sc5-panel hidden w-[292px] shrink-0 rounded-2xl p-5 xl:block min-[1400px]:w-[324px]"
            >
              <ConflictInspectorContent
                {...baseInspectorProps}
                showUndoAction={false}
                compactChangeSummary
                confirmButtonRef={isDesktop ? confirmButtonRef : undefined}
                headingRef={isDesktop ? inspectorHeadingRef : undefined}
                onSelectMovedEvent={
                  state.lastReschedule ? handleSelectMovedEvent : undefined
                }
                showCloseButton={state.selectedOccurrenceId !== null}
                onClose={handleCloseDesktopInspector}
              />
            </aside>
          </div>
          </>
        ) : state.activeSection === "assignments" ? (
          <>
            <header className="flex flex-col gap-2 px-0.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {copy.brand.breadcrumbAssignments}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                  <Database
                    className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]"
                    aria-hidden="true"
                  />
                  <span>{copy.grid.demoBannerBadge}</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                Atividades
              </h1>
              <p className="text-xs font-medium text-[var(--sc5-text-muted)]">
                Entregas pendentes aparecem automaticamente na faixa do dia em{" "}
                <span className="font-semibold text-[var(--sc5-text-secondary)]">
                  Planejar
                </span>
                . Os dados desta prévia ficam apenas em memória e voltam ao
                estado inicial ao recarregar a página.
              </p>
            </header>

            <div className="min-w-0 flex-1">
              <AssignmentsDailyView
                copy={copy}
                theme={state.theme}
                fixtureLoaded={state.fixtureLoaded}
                subjects={state.subjects}
                assignments={state.assignments}
                selectedDate={state.selectedDate}
                onLoadFixture={() =>
                  dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                }
                onAddAssignment={handleAddAssignment}
                onUpdateAssignment={handleUpdateAssignment}
                onToggleAssignmentStatus={handleToggleAssignmentStatus}
                onDeleteAssignment={handleDeleteAssignment}
                onJumpToScheduleDate={(date) =>
                  handleJumpToScheduleDate(date, null)
                }
              />
            </div>
          </>
        ) : state.activeSection === "assessments" ? (
          <>
            <header className="flex flex-col gap-2 px-0.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {copy.brand.breadcrumbAssessments}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                  <Database
                    className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]"
                    aria-hidden="true"
                  />
                  <span>{copy.grid.demoBannerBadge}</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                Avaliações e lembretes
              </h1>
              <p className="text-xs font-medium text-[var(--sc5-text-muted)]">
                Lembretes calculados no próprio app (sem notificações do
                navegador) com base na data fictícia de referência{" "}
                <span className="font-semibold text-[var(--sc5-text-secondary)]">
                  09/12/2026
                </span>
                . Alterações ficam apenas em memória e são descartadas ao
                recarregar a página.
              </p>
            </header>

            <div className="min-w-0 flex-1">
              <AssessmentsDailyView
                copy={copy}
                theme={state.theme}
                fixtureLoaded={state.fixtureLoaded}
                subjects={state.subjects}
                assessments={state.assessments}
                assessmentScheduleMeta={state.assessmentScheduleMeta}
                selectedDate={state.selectedDate}
                onLoadFixture={() =>
                  dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                }
                onAddAssessment={handleAddAssessment}
                onUpdateAssessment={handleUpdateAssessment}
                onDeleteAssessment={handleDeleteAssessment}
                onJumpToScheduleAssessment={(date, occurrenceId) =>
                  handleJumpToScheduleDate(date, occurrenceId)
                }
              />
            </div>
          </>
        ) : state.activeSection === "subjects" ? (
          <>
            <header className="flex flex-col gap-2 px-0.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {copy.brand.breadcrumbSubjects}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                  <Database
                    className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]"
                    aria-hidden="true"
                  />
                  <span>{copy.grid.demoBannerBadge}</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                Disciplinas
              </h1>
              <p className="text-xs font-medium text-[var(--sc5-text-muted)]">
                Fonte única em memória para disciplinas ativas e arquivadas.
                Renomear atualiza agenda, entregas, avaliações, estudos e
                desempenho; a exclusão é bloqueada quando há vínculos.
              </p>
            </header>

            <div className="min-w-0 flex-1">
              <SubjectsAcademicView
                copy={copy}
                theme={state.theme}
                fixtureLoaded={state.fixtureLoaded}
                subjects={state.subjects}
                baseScheduleItems={state.baseScheduleItems}
                assignments={state.assignments}
                assessments={state.assessments}
                studySessions={state.studySessions}
                onLoadFixture={() =>
                  dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                }
                onAddSubject={handleAddSubject}
                onUpdateSubject={handleUpdateSubject}
                onToggleArchiveSubject={handleToggleArchiveSubject}
                onDeleteSubject={handleDeleteSubject}
              />
            </div>
          </>
        ) : state.activeSection === "study" ? (
          <>
            <header className="flex flex-col gap-2 px-0.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {copy.brand.breadcrumbStudy}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                  <Database
                    className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]"
                    aria-hidden="true"
                  />
                  <span>{copy.grid.demoBannerBadge}</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                Estudos
              </h1>
              <p className="text-xs font-medium text-[var(--sc5-text-muted)]">
                Registro manual de sessões concluídas em minutos (segunda a
                domingo). Blocos planejados em Planejar nunca contam como tempo
                estudado.
              </p>
            </header>

            <div className="min-w-0 flex-1">
              <StudyLogView
                copy={copy}
                theme={state.theme}
                fixtureLoaded={state.fixtureLoaded}
                subjects={state.subjects}
                studySessions={state.studySessions}
                selectedDate={state.selectedDate}
                onLoadFixture={() =>
                  dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                }
                onNavigateWeek={(deltaWeeks) =>
                  dispatch({ type: "NAVIGATE_WEEK", deltaWeeks })
                }
                onJumpToToday={() => dispatch({ type: "JUMP_TO_TODAY" })}
                onAddStudySession={handleAddStudySession}
                onUpdateStudySession={handleUpdateStudySession}
                onDeleteStudySession={handleDeleteStudySession}
              />
            </div>
          </>
        ) : (
          <>
            <header className="flex flex-col gap-2 px-0.5 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--sc5-text-muted)]">
                  {copy.brand.breadcrumbPerformance}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-text-secondary)]">
                  <Database
                    className="h-2.5 w-2.5 shrink-0 text-[var(--sc5-accent)]"
                    aria-hidden="true"
                  />
                  <span>{copy.grid.demoBannerBadge}</span>
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--sc5-text)] sm:text-3xl">
                Desempenho
              </h1>
              <p className="text-xs font-medium text-[var(--sc5-text-muted)]">
                Médias ponderadas reais (apenas disciplinas ativas com nota,
                preservando 0,00 distinto de —) e minutos registrados em Estudos
                por dia da semana.
              </p>
            </header>

            <div className="min-w-0 flex-1">
              <PerformanceAcademicView
                copy={copy}
                theme={state.theme}
                fixtureLoaded={state.fixtureLoaded}
                gradedPerformanceSampleLoaded={
                  state.gradedPerformanceSampleLoaded
                }
                subjects={state.subjects}
                assessments={state.assessments}
                studySessions={state.studySessions}
                selectedDate={state.selectedDate}
                onLoadFixture={() =>
                  dispatch({ type: "LOAD_FICTIONAL_FIXTURE" })
                }
                onLoadGradedSample={handleLoadGradedSample}
                onNavigateWeek={(deltaWeeks) =>
                  dispatch({ type: "NAVIGATE_WEEK", deltaWeeks })
                }
                onJumpToToday={() => dispatch({ type: "JUMP_TO_TODAY" })}
                onOpenStudyLog={() => handleSectionChange("study")}
              />
            </div>
          </>
        )}
            </div>
          </main>
        </div>
      </div>

      {/* Compact & intermediate viewport (<1280px) accessible conflict & event details sheet */}
      <MobileInspectorSheet
        open={effectiveSheetOpen}
        theme={state.theme}
        desktopBreakpoint="xl"
        hasStickyFooter
        title={
          selectedOccurrence?.title ??
          (state.fixtureLoaded
            ? copy.inspector.noSelectionHeading
            : copy.inspector.optInHeading)
        }
        description={copy.inspector.sheetDescription}
        getReturnFocusTarget={() => {
          const schedule = scheduleMainRef.current;
          const headerConflict = schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-header-conflict-action]",
          );
          const dayConflict = schedule?.querySelector<HTMLButtonElement>(
            "[data-sc5-conflict-trigger]",
          );
          const activeAgendaEvent = schedule?.querySelector<HTMLButtonElement>(
            '[data-sc5-agenda-event][aria-pressed="true"]',
          );
          const selectedGridEvent = schedule?.querySelector<HTMLButtonElement>(
            '[data-sc5-event-id][data-selected="true"]',
          );
          const orderedReplacements =
            sheetTriggerKind === "header-conflict"
              ? [
                  headerConflict,
                  bannerUndoButtonRef.current,
                  dayConflict,
                  activeAgendaEvent,
                  selectedGridEvent,
                  schedule,
                ]
              : [
                  dayConflict,
                  headerConflict,
                  activeAgendaEvent,
                  selectedGridEvent,
                  bannerUndoButtonRef.current,
                  schedule,
                ];

          return resolveDeeplyVisibleFocusable([
            sheetTriggerEl,
            ...orderedReplacements,
          ]);
        }}
        onOpenChange={handleMobileSheetOpenChange}
      >
        <ConflictInspectorContent
          {...baseInspectorProps}
          stickyActionFooter
          showUndoAction
          compactChangeSummary
          confirmButtonRef={confirmButtonRef}
          undoButtonRef={undoButtonRef}
          headingRef={inspectorHeadingRef}
          onSelectMovedEvent={
            state.lastReschedule ? handleSelectMovedEvent : undefined
          }
          showCloseButton
          onClose={() => handleMobileSheetOpenChange(false)}
        />
      </MobileInspectorSheet>
    </div>
  );
}
