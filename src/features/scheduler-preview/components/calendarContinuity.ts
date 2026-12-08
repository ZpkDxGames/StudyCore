import type { CivilDate } from "../types";

export const WEEK_GRID_START_HOUR = 8;
export const WEEK_GRID_END_HOUR = 18;
export const WEEK_GRID_START_MINUTES = WEEK_GRID_START_HOUR * 60;
export const WEEK_GRID_HOUR_HEIGHT_PX = 56;
export const WEEK_GRID_TIME_RAIL_WIDTH_PX = 58;
export const WEEK_GRID_DAY_COUNT = 7;
export const WEEK_GRID_EVENT_LEAD_MINUTES = 30;

export type CalendarSurface = "desktop-grid" | "compact-agenda";
export type CalendarFocusKind = "day" | "event" | "conflict-trigger";

export interface TrackedCalendarFocus {
  readonly surface: CalendarSurface;
  readonly kind: CalendarFocusKind;
  readonly date: CivilDate | null;
  readonly itemId: string | null;
  readonly occurrenceId: string | null;
  readonly element: HTMLElement;
}

export interface GridScrollMetrics {
  readonly scrollTop: number;
  readonly scrollLeft: number;
  readonly scrollHeight: number;
  readonly scrollWidth: number;
  readonly clientHeight: number;
  readonly clientWidth: number;
}

export interface CalendarGridReadingAnchor {
  readonly anchorMinutes: number;
  readonly atTop: boolean;
  readonly horizontalColumnOffset: number;
  readonly atLeft: boolean;
  readonly weekMonday: string;
  readonly selectedDate: CivilDate;
  readonly selectedOccurrenceId: string | null;
  readonly hasUserScroll: boolean;
}

export interface DesktopSelectionSnapshot {
  readonly weekMonday: string;
  readonly selectedDate: CivilDate;
  readonly selectedOccurrenceId: string | null;
}

export interface GridRestoreContext {
  readonly weekMonday: string;
  readonly selectedDate: CivilDate;
  readonly selectedOccurrenceId: string | null;
  readonly selectedEventStartMinutes: number | null;
  readonly selectedDayIndex: number;
  readonly isSurfaceReturn: boolean;
  /**
   * Semantic selection captured at the end of the last committed desktop visit.
   * Separated from the scroll reading anchor so selecting another event on desktop
   * without scrolling is never misclassified as a compact-layout selection change.
   */
  readonly lastDesktopSelection?: DesktopSelectionSnapshot | null;
}

export interface ComputedGridScroll {
  readonly scrollTop: number;
  readonly scrollLeft: number;
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(max, Math.max(min, value));
}

function getDayColumnWidth(scrollWidth: number): number {
  return Math.max(
    1,
    (Math.max(WEEK_GRID_TIME_RAIL_WIDTH_PX + 7, scrollWidth) -
      WEEK_GRID_TIME_RAIL_WIDTH_PX) /
      WEEK_GRID_DAY_COUNT,
  );
}

/**
 * Captures the user's meaningful reading position inside the desktop week grid
 * using clock minutes (vertical) and fractional day-column index (horizontal),
 * returning null when the grid container is hidden or collapsed (0x0).
 */
export function captureGridReadingAnchor(
  metrics: GridScrollMetrics,
  context: {
    readonly weekMonday: string;
    readonly selectedDate: CivilDate;
    readonly selectedOccurrenceId: string | null;
  },
): CalendarGridReadingAnchor | null {
  if (metrics.clientHeight <= 0 || metrics.clientWidth <= 0) {
    return null;
  }

  const safeTop = Math.max(0, metrics.scrollTop);
  const safeLeft = Math.max(0, metrics.scrollLeft);
  const dayColumnWidth = getDayColumnWidth(metrics.scrollWidth);

  return {
    anchorMinutes:
      WEEK_GRID_START_MINUTES + (safeTop / WEEK_GRID_HOUR_HEIGHT_PX) * 60,
    atTop: safeTop <= 1,
    horizontalColumnOffset: safeLeft <= 1 ? 0 : safeLeft / dayColumnWidth,
    atLeft: safeLeft <= 1,
    weekMonday: context.weekMonday,
    selectedDate: context.selectedDate,
    selectedOccurrenceId: context.selectedOccurrenceId,
    hasUserScroll: safeTop > 1 || safeLeft > 1,
  };
}

/**
 * Computes an in-range (scrollTop, scrollLeft) for the desktop week grid after a
 * resize or a round-trip back from the compact day agenda.
 *
 * - When the grid survives a resize (or returns with the same semantic selection
 *   as the end of the last desktop visit), restores the saved clock-minute /
 *   day-column reading anchor clamped to valid bounds.
 * - When returning from compact after the user chose a different day or event
 *   while away, anchors to the newly selected event's start time (minus a 30-min
 *   reading lead) and brings the selected day column into view horizontally.
 */
export function computeRestoredGridScroll(
  metrics: GridScrollMetrics,
  anchor: CalendarGridReadingAnchor | null,
  context: GridRestoreContext,
): ComputedGridScroll {
  if (metrics.clientHeight <= 0 || metrics.clientWidth <= 0) {
    return {
      scrollTop: metrics.scrollTop,
      scrollLeft: metrics.scrollLeft,
    };
  }

  const maxScrollTop = Math.max(0, metrics.scrollHeight - metrics.clientHeight);
  const maxScrollLeft = Math.max(0, metrics.scrollWidth - metrics.clientWidth);
  const dayColumnWidth = getDayColumnWidth(metrics.scrollWidth);

  const baselineSelection: DesktopSelectionSnapshot | null =
    context.lastDesktopSelection !== undefined
      ? context.lastDesktopSelection
      : anchor
        ? {
            weekMonday: anchor.weekMonday,
            selectedDate: anchor.selectedDate,
            selectedOccurrenceId: anchor.selectedOccurrenceId,
          }
        : null;

  const selectionChangedWhileAway =
    context.isSurfaceReturn &&
    baselineSelection !== null &&
    (baselineSelection.weekMonday !== context.weekMonday ||
      baselineSelection.selectedDate !== context.selectedDate ||
      baselineSelection.selectedOccurrenceId !== context.selectedOccurrenceId);

  if (selectionChangedWhileAway) {
    let nextTop = 0;
    if (context.selectedEventStartMinutes !== null) {
      const targetMinutes = Math.max(
        WEEK_GRID_START_MINUTES,
        context.selectedEventStartMinutes - WEEK_GRID_EVENT_LEAD_MINUTES,
      );
      nextTop = Math.round(
        ((targetMinutes - WEEK_GRID_START_MINUTES) / 60) *
          WEEK_GRID_HOUR_HEIGHT_PX,
      );
    } else if (
      anchor !== null &&
      anchor.weekMonday === context.weekMonday &&
      !anchor.atTop
    ) {
      nextTop = Math.round(
        ((anchor.anchorMinutes - WEEK_GRID_START_MINUTES) / 60) *
          WEEK_GRID_HOUR_HEIGHT_PX,
      );
    }

    let nextLeft = 0;
    if (maxScrollLeft > 0 && context.selectedDayIndex >= 0) {
      const visibleDaysWidth = Math.max(
        1,
        metrics.clientWidth - WEEK_GRID_TIME_RAIL_WIDTH_PX,
      );
      const colStart = context.selectedDayIndex * dayColumnWidth;
      const colEnd = colStart + dayColumnWidth;
      if (colEnd > visibleDaysWidth) {
        nextLeft = Math.round(colEnd - visibleDaysWidth);
      } else {
        nextLeft = Math.round(colStart);
      }
    }

    return {
      scrollTop: clamp(nextTop, 0, maxScrollTop),
      scrollLeft: clamp(nextLeft, 0, maxScrollLeft),
    };
  }

  if (!anchor) {
    return {
      scrollTop: clamp(Math.round(metrics.scrollTop), 0, maxScrollTop),
      scrollLeft: clamp(Math.round(metrics.scrollLeft), 0, maxScrollLeft),
    };
  }

  const nextTop = anchor.atTop
    ? 0
    : clamp(
        Math.round(
          ((anchor.anchorMinutes - WEEK_GRID_START_MINUTES) / 60) *
            WEEK_GRID_HOUR_HEIGHT_PX,
        ),
        0,
        maxScrollTop,
      );

  const nextLeft = anchor.atLeft
    ? 0
    : clamp(
        Math.round(anchor.horizontalColumnOffset * dayColumnWidth),
        0,
        maxScrollLeft,
      );

  return {
    scrollTop: nextTop,
    scrollLeft: nextLeft,
  };
}

/**
 * Identifies whether a focus target belongs to the desktop week grid or compact
 * day agenda so focus is restored ONLY when a calendar day/event control becomes
 * hidden by a responsive layout change.
 */
export function identifyCalendarFocus(
  target: EventTarget | null,
  selectedDate: CivilDate,
): TrackedCalendarFocus | null {
  if (!(target instanceof HTMLElement)) {
    return null;
  }

  const inDesktopShell = target.closest("[data-sc5-desktop-week-shell]");
  if (inDesktopShell) {
    const weekHeaderDate = target.getAttribute("data-sc5-week-header");
    if (weekHeaderDate) {
      return {
        surface: "desktop-grid",
        kind: "day",
        date: weekHeaderDate as CivilDate,
        itemId: null,
        occurrenceId: null,
        element: target,
      };
    }

    const eventItemId = target.getAttribute("data-sc5-event-id");
    if (eventItemId) {
      const colDate =
        target
          .closest<HTMLElement>("[data-sc5-day-column]")
          ?.getAttribute("data-sc5-day-column") ?? selectedDate;
      return {
        surface: "desktop-grid",
        kind: "event",
        date: colDate as CivilDate,
        itemId: eventItemId,
        occurrenceId: target.getAttribute("data-sc5-occurrence-id"),
        element: target,
      };
    }
    return null;
  }

  const inCompactShell = target.closest("[data-sc5-compact-agenda-shell]");
  if (inCompactShell) {
    const stripDate = target.getAttribute("data-sc5-strip-day");
    if (stripDate) {
      return {
        surface: "compact-agenda",
        kind: "day",
        date: stripDate as CivilDate,
        itemId: null,
        occurrenceId: null,
        element: target,
      };
    }

    const agendaItemId = target.getAttribute("data-sc5-agenda-event");
    if (agendaItemId) {
      return {
        surface: "compact-agenda",
        kind: "event",
        date: selectedDate,
        itemId: agendaItemId,
        occurrenceId: target.getAttribute("data-sc5-occurrence-id"),
        element: target,
      };
    }

    if (target.hasAttribute("data-sc5-conflict-trigger")) {
      return {
        surface: "compact-agenda",
        kind: "conflict-trigger",
        date: selectedDate,
        itemId: null,
        occurrenceId: null,
        element: target,
      };
    }
  }

  return null;
}

export interface ViewportRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface UsableViewportBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export interface StickyOcclusionInsets {
  readonly top?: number;
  readonly left?: number;
  readonly bottom?: number;
  readonly right?: number;
}

/**
 * Intersects the visual viewport bounds with any clipping scrollport ancestors
 * and optional sticky header/rail occlusion edges.
 */
export function intersectUsableBounds(
  visualViewportBounds: UsableViewportBounds,
  clippingRects: readonly UsableViewportBounds[] = [],
  stickyInsets?: StickyOcclusionInsets,
): UsableViewportBounds {
  let left = visualViewportBounds.left;
  let top = visualViewportBounds.top;
  let right = visualViewportBounds.right;
  let bottom = visualViewportBounds.bottom;

  for (const clip of clippingRects) {
    left = Math.max(left, clip.left);
    top = Math.max(top, clip.top);
    right = Math.min(right, clip.right);
    bottom = Math.min(bottom, clip.bottom);
  }

  if (stickyInsets?.top !== undefined) {
    top = Math.max(top, stickyInsets.top);
  }
  if (stickyInsets?.left !== undefined) {
    left = Math.max(left, stickyInsets.left);
  }
  if (stickyInsets?.bottom !== undefined) {
    bottom = Math.min(bottom, stickyInsets.bottom);
  }
  if (stickyInsets?.right !== undefined) {
    right = Math.min(right, stickyInsets.right);
  }

  return { left, top, right, bottom };
}

/**
 * Returns true ONLY when elementRect has positive layout area and sits fully
 * within usableBounds (with 1px subpixel rounding tolerance).
 */
export function isRectWithinUsableBounds(
  elementRect: ViewportRect,
  usableBounds: UsableViewportBounds,
  tolerancePx = 1,
): boolean {
  if (elementRect.width <= 0 || elementRect.height <= 0) {
    return false;
  }
  if (
    usableBounds.right <= usableBounds.left ||
    usableBounds.bottom <= usableBounds.top
  ) {
    return false;
  }
  return (
    elementRect.top >= usableBounds.top - tolerancePx &&
    elementRect.bottom <= usableBounds.bottom + tolerancePx &&
    elementRect.left >= usableBounds.left - tolerancePx &&
    elementRect.right <= usableBounds.right + tolerancePx
  );
}

/**
 * Returns the current visual viewport bounds in layout-viewport coordinates
 * (matching Element.getBoundingClientRect()), accounting for pinch-zoom/pan offsets.
 */
export function getVisualViewportBounds(): UsableViewportBounds {
  if (typeof window === "undefined") {
    return { left: 0, top: 0, right: 0, bottom: 0 };
  }
  const vv = window.visualViewport;
  if (vv && vv.width > 0 && vv.height > 0) {
    return {
      left: vv.offsetLeft,
      top: vv.offsetTop,
      right: vv.offsetLeft + vv.width,
      bottom: vv.offsetTop + vv.height,
    };
  }
  return {
    left: 0,
    top: 0,
    right: window.innerWidth,
    bottom: window.innerHeight,
  };
}

function isClippingOverflow(value: string): boolean {
  return (
    value === "auto" ||
    value === "scroll" ||
    value === "hidden" ||
    value === "clip"
  );
}

function isDomFocusableNotHidden(element: HTMLElement): boolean {
  if (
    !element.isConnected ||
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-hidden") === "true" ||
    element.closest("[hidden]")
  ) {
    return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    let node: HTMLElement | null = element;
    while (node) {
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      node = node.parentElement;
    }
  }
  return true;
}

/**
 * Checks whether an element is genuinely visible and unoccluded within the
 * visual viewport, any clipping ancestor scrollports, and desktop week-grid
 * sticky headers / time rail.
 */
export function isElementUsablyVisible(element: HTMLElement): boolean {
  if (!isDomFocusableNotHidden(element)) {
    return false;
  }

  const rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return false;
  }

  const clippingRects: UsableViewportBounds[] = [];
  let ancestor: HTMLElement | null = element.parentElement;
  while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
    const isGridScroll = ancestor.hasAttribute("data-sc5-week-grid-scroll");
    let clipsX = isGridScroll;
    let clipsY = isGridScroll;

    if (
      typeof window !== "undefined" &&
      typeof window.getComputedStyle === "function"
    ) {
      const style = window.getComputedStyle(ancestor);
      clipsX = clipsX || isClippingOverflow(style.overflowX);
      clipsY = clipsY || isClippingOverflow(style.overflowY);
    }

    if (clipsX || clipsY) {
      const clipRect = ancestor.getBoundingClientRect();
      if (clipRect.width > 0 && clipRect.height > 0) {
        clippingRects.push({
          left: clipsX ? clipRect.left : Number.NEGATIVE_INFINITY,
          right: clipsX ? clipRect.right : Number.POSITIVE_INFINITY,
          top: clipsY ? clipRect.top : Number.NEGATIVE_INFINITY,
          bottom: clipsY ? clipRect.bottom : Number.POSITIVE_INFINITY,
        });
      }
    }
    ancestor = ancestor.parentElement;
  }

  const stickyInsets: { top?: number; left?: number } = {};
  const gridScroll = element.closest<HTMLElement>("[data-sc5-week-grid-scroll]");
  if (gridScroll) {
    const stickyHeader = gridScroll.querySelector<HTMLElement>(
      "[data-sc5-week-grid-sticky-header]",
    );
    if (stickyHeader && !stickyHeader.contains(element)) {
      const headerRect = stickyHeader.getBoundingClientRect();
      if (headerRect.height > 0) {
        stickyInsets.top = headerRect.bottom;
      }
    }

    const timeRail = gridScroll.querySelector<HTMLElement>(
      "[data-sc5-week-grid-time-rail]",
    );
    if (timeRail && !timeRail.contains(element)) {
      const railRect = timeRail.getBoundingClientRect();
      if (railRect.width > 0) {
        stickyInsets.left = railRect.right;
      }
    }
  }

  const usableBounds = intersectUsableBounds(
    getVisualViewportBounds(),
    clippingRects,
    stickyInsets,
  );
  return isRectWithinUsableBounds(rect, usableBounds);
}

/**
 * Resolves the best genuinely visible matching calendar control after crossing
 * between desktop week grid and compact day agenda:
 * 1. Exact corresponding event/day control ONLY when within the usable viewport
 *    and not clipped or occluded by sticky headers/scrollports.
 * 2. Otherwise a visible same-day control.
 * 3. Otherwise the visible calendar heading as final fallback (never an off-screen
 *    element or BODY).
 */
export function resolveCalendarFocusTarget(
  root: HTMLElement,
  tracked: TrackedCalendarFocus,
  targetSurface: CalendarSurface,
  selectedDate: CivilDate,
): HTMLElement | null {
  const targetDate = tracked.date ?? selectedDate;
  const heading = root.querySelector<HTMLElement>("[data-sc5-calendar-heading]");
  const candidates: HTMLElement[] = [];

  const pushUnique = (el: HTMLElement | null) => {
    if (el && !candidates.includes(el)) {
      candidates.push(el);
    }
  };

  if (targetSurface === "compact-agenda") {
    const compactShell = root.querySelector<HTMLElement>(
      "[data-sc5-compact-agenda-shell]",
    );
    if (compactShell) {
      if (tracked.kind === "event") {
        if (tracked.occurrenceId) {
          pushUnique(
            compactShell.querySelector<HTMLButtonElement>(
              `[data-sc5-occurrence-id="${tracked.occurrenceId}"]`,
            ),
          );
        }
        if (tracked.itemId) {
          pushUnique(
            compactShell.querySelector<HTMLButtonElement>(
              `[data-sc5-agenda-event="${tracked.itemId}"]`,
            ),
          );
        }
      }

      pushUnique(
        compactShell.querySelector<HTMLButtonElement>(
          `[data-sc5-strip-day="${targetDate}"]`,
        ),
      );
      if (selectedDate !== targetDate) {
        pushUnique(
          compactShell.querySelector<HTMLButtonElement>(
            `[data-sc5-strip-day="${selectedDate}"]`,
          ),
        );
      }
      if (targetDate === selectedDate) {
        pushUnique(
          compactShell.querySelector<HTMLButtonElement>(
            "[data-sc5-conflict-trigger]",
          ),
        );
      }
    }
    pushUnique(heading);
  } else {
    const desktopShell = root.querySelector<HTMLElement>(
      "[data-sc5-desktop-week-shell]",
    );
    if (desktopShell) {
      if (tracked.kind === "event") {
        if (tracked.occurrenceId) {
          pushUnique(
            desktopShell.querySelector<HTMLButtonElement>(
              `[data-sc5-occurrence-id="${tracked.occurrenceId}"]`,
            ),
          );
        }
        if (tracked.itemId) {
          pushUnique(
            desktopShell.querySelector<HTMLButtonElement>(
              `[data-sc5-day-column="${targetDate}"] [data-sc5-event-id="${tracked.itemId}"]`,
            ),
          );
          pushUnique(
            desktopShell.querySelector<HTMLButtonElement>(
              `[data-sc5-event-id="${tracked.itemId}"]`,
            ),
          );
        }
      }

      if (tracked.kind === "conflict-trigger") {
        pushUnique(
          desktopShell.querySelector<HTMLButtonElement>(
            `[data-sc5-day-column="${selectedDate}"] [data-sc5-event-id][data-has-conflict="true"]`,
          ),
        );
        pushUnique(
          root.querySelector<HTMLButtonElement>(
            "[data-sc5-header-conflict-action]",
          ),
        );
      }

      pushUnique(
        desktopShell.querySelector<HTMLButtonElement>(
          `[data-sc5-week-header="${targetDate}"]`,
        ),
      );
      if (selectedDate !== targetDate) {
        pushUnique(
          desktopShell.querySelector<HTMLButtonElement>(
            `[data-sc5-week-header="${selectedDate}"]`,
          ),
        );
      }
    }
    pushUnique(heading);
  }

  if (candidates.length === 0) {
    return null;
  }

  // Distinguish real browser / geometry-mocked layout from unmeasured jsdom (where every rect is 0x0)
  const hasMeasuredLayout = candidates.some((el) => {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 || rect.height > 0;
  });

  if (hasMeasuredLayout) {
    for (const candidate of candidates) {
      if (isElementUsablyVisible(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  for (const candidate of candidates) {
    if (isDomFocusableNotHidden(candidate)) {
      return candidate;
    }
  }
  return null;
}
