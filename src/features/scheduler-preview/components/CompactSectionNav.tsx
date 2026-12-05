"use client";

import {
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SchedulerCopy } from "../i18n/pt-BR";
import type { DailyWorkSection } from "../types";

export interface CompactSectionNavProps {
  readonly copy: SchedulerCopy;
  readonly fixtureLoaded: boolean;
  readonly activeSection: DailyWorkSection;
  readonly pendingAssignmentsCount: number;
  readonly upcomingRemindersCount: number;
  readonly activeSubjectsCount: number;
  /** Optional controlled open state so parent shell can coordinate breakpoint focus continuity cleanly. */
  readonly open?: boolean;
  readonly onOpenChange?: (nextOpen: boolean) => void;
  readonly onSelectSection: (section: DailyWorkSection) => void;
  readonly onFocusMainContent: () => void;
}

interface SectionNavMeta {
  readonly id: DailyWorkSection;
  readonly group: "daily" | "tools";
  readonly label: string;
  readonly badge: number;
  readonly accentBg: string;
  readonly accentInk: string;
  readonly icon: typeof Calendar;
}

export interface DropdownViewportLayout {
  readonly placement: "below" | "above";
  readonly maxHeight: number;
  readonly gap: number;
}

export interface TriggerRectSnapshot {
  readonly top: number;
  readonly bottom: number;
  readonly height: number;
}

export interface VisualViewportSnapshot {
  readonly top: number;
  readonly height: number;
}

const TABLET_MEDIA_QUERY = "(min-width: 768px)";
const DISCLOSURE_PANEL_ID = "sc5-compact-section-list";
const DROPDOWN_GAP_PX = 8;
const VIEWPORT_MARGIN_PX = 12;
const MIN_COMFORTABLE_BELOW_PX = 180;

const DEFAULT_DROPDOWN_LAYOUT: DropdownViewportLayout = {
  placement: "below",
  maxHeight: 320,
  gap: DROPDOWN_GAP_PX,
};

/**
 * Pure visual-viewport clamping calculation for the compact phone disclosure panel.
 * Computes exact available height below and above the trigger in visual-viewport
 * coordinates (accounting for anchor position, page scroll, browser chrome, and zoom),
 * flipping upward only when space below is cramped and space above is genuinely larger.
 * Guarantees panel bounds remain strictly inside [viewportTop + margin, viewportBottom - margin].
 */
export function computeDropdownViewportLayout(
  triggerRect: TriggerRectSnapshot,
  viewport: VisualViewportSnapshot,
  options?: {
    readonly gap?: number;
    readonly margin?: number;
    readonly minComfortableBelow?: number;
  },
): DropdownViewportLayout {
  const gap = options?.gap ?? DROPDOWN_GAP_PX;
  const margin = options?.margin ?? VIEWPORT_MARGIN_PX;
  const minComfortableBelow =
    options?.minComfortableBelow ?? MIN_COMFORTABLE_BELOW_PX;

  const viewportTop = Number.isFinite(viewport.top) ? viewport.top : 0;
  const viewportHeight =
    Number.isFinite(viewport.height) && viewport.height > 0
      ? viewport.height
      : 640;
  const viewportBottom = viewportTop + viewportHeight;

  // Unmeasured zero-rect fallback (e.g., jsdom without mocked layout geometry)
  if (
    triggerRect.height === 0 &&
    triggerRect.top === 0 &&
    triggerRect.bottom === 0
  ) {
    return {
      placement: "below",
      maxHeight: Math.max(120, Math.floor(viewportHeight - margin * 2)),
      gap,
    };
  }

  const belowTop = triggerRect.bottom + gap;
  const spaceBelow = Math.max(
    0,
    Math.floor(viewportBottom - belowTop - margin),
  );
  const aboveBottom = triggerRect.top - gap;
  const spaceAbove = Math.max(
    0,
    Math.floor(aboveBottom - (viewportTop + margin)),
  );

  const placement: "below" | "above" =
    spaceBelow >= minComfortableBelow || spaceBelow >= spaceAbove
      ? "below"
      : "above";

  const available = placement === "below" ? spaceBelow : spaceAbove;
  const hardViewportCap = Math.max(0, Math.floor(viewportHeight - margin * 2));
  const maxHeight = Math.min(available, hardViewportCap);

  return {
    placement,
    maxHeight,
    gap,
  };
}

/**
 * Responsive compact navigation rendered inside the single <header data-sc5-compact-bar>
 * banner below 1280px:
 * - Below 768px (phone): single accessible disclosure/dropdown showing the active section
 *   label (no ARIA menu roles; native buttons, Escape returns focus to trigger, outside
 *   dismissal, visual-viewport scroll clamping, automatic close on >=768px breakpoint change).
 * - 768px..1279px (tablet): inline 6-section navigation bar.
 * CSS-driven visibility keeps SSR/client hydration identical and guarantees one visible
 * named <nav> across 767/768px and 1279/1280px.
 */
export function CompactSectionNav({
  copy,
  fixtureLoaded,
  activeSection,
  pendingAssignmentsCount,
  upcomingRemindersCount,
  activeSubjectsCount,
  open: controlledOpen,
  onOpenChange,
  onSelectSection,
  onFocusMainContent,
}: CompactSectionNavProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const [panelLayout, setPanelLayout] = useState<DropdownViewportLayout>(
    DEFAULT_DROPDOWN_LAYOUT,
  );
  const disclosureRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const measurePanelLayout = useCallback((): DropdownViewportLayout => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === "undefined") {
      return DEFAULT_DROPDOWN_LAYOUT;
    }
    const rect = trigger.getBoundingClientRect();
    const vv = window.visualViewport;
    return computeDropdownViewportLayout(
      { top: rect.top, bottom: rect.bottom, height: rect.height },
      {
        top: vv?.offsetTop ?? 0,
        height: vv?.height ?? window.innerHeight,
      },
    );
  }, []);

  const handleToggleOpen = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setPanelLayout(measurePanelLayout());
    setOpen(true);
  };

  const items: readonly SectionNavMeta[] = [
    {
      id: "plan",
      group: "daily",
      label: copy.brand.navPlan,
      badge: 0,
      accentBg: "var(--sc5-kpi-indigo-bg)",
      accentInk: "var(--sc5-kpi-indigo-accent)",
      icon: Calendar,
    },
    {
      id: "assignments",
      group: "daily",
      label: copy.brand.navAssignments,
      badge: pendingAssignmentsCount,
      accentBg: "var(--sc5-kpi-sage-bg)",
      accentInk: "var(--sc5-kpi-sage-accent)",
      icon: CheckSquare,
    },
    {
      id: "assessments",
      group: "daily",
      label: copy.brand.navAssessments,
      badge: upcomingRemindersCount,
      accentBg: "var(--sc5-kpi-violet-bg)",
      accentInk: "var(--sc5-kpi-violet-accent)",
      icon: Bell,
    },
    {
      id: "subjects",
      group: "tools",
      label: copy.brand.navSubjects,
      badge: activeSubjectsCount,
      accentBg: "var(--sc5-kpi-indigo-bg)",
      accentInk: "var(--sc5-kpi-indigo-accent)",
      icon: BookOpen,
    },
    {
      id: "study",
      group: "tools",
      label: copy.brand.navStudy,
      badge: 0,
      accentBg: "var(--sc5-kpi-sky-bg)",
      accentInk: "var(--sc5-kpi-sky-accent)",
      icon: Clock,
    },
    {
      id: "performance",
      group: "tools",
      label: copy.brand.navPerformance,
      badge: 0,
      accentBg: "var(--sc5-kpi-amber-bg)",
      accentInk: "var(--sc5-kpi-amber-accent)",
      icon: BarChart3,
    },
  ];

  const activeItem =
    items.find((item) => item.id === activeSection) ?? items[0]!;
  const ActiveIcon = activeItem.icon;

  // Close the phone disclosure on Escape (restoring exact trigger focus) and outside pointer dismissal
  useEffect(() => {
    if (!open || typeof document === "undefined") {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };

    const handlePointerDown = (event: PointerEvent | MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Node &&
        disclosureRef.current &&
        !disclosureRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open, setOpen]);

  // Dynamically recompute visual-viewport clamping on resize, scroll, visualViewport zoom, and anchor size changes
  useEffect(() => {
    if (!open || typeof window === "undefined") {
      return;
    }

    const handleViewportUpdate = () => {
      setPanelLayout(measurePanelLayout());
    };

    window.addEventListener("resize", handleViewportUpdate, { passive: true });
    window.addEventListener("scroll", handleViewportUpdate, {
      passive: true,
      capture: true,
    });

    const vv = window.visualViewport;
    vv?.addEventListener("resize", handleViewportUpdate);
    vv?.addEventListener("scroll", handleViewportUpdate);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver === "function" && triggerRef.current) {
      observer = new ResizeObserver(handleViewportUpdate);
      observer.observe(triggerRef.current);
    }

    return () => {
      window.removeEventListener("resize", handleViewportUpdate);
      window.removeEventListener("scroll", handleViewportUpdate, true);
      vv?.removeEventListener("resize", handleViewportUpdate);
      vv?.removeEventListener("scroll", handleViewportUpdate);
      observer?.disconnect();
    };
  }, [open, measurePanelLayout]);

  // Fallback self-dismissal when uncontrolled and viewport crosses >=768px
  useEffect(() => {
    if (
      isControlled ||
      typeof window === "undefined" ||
      typeof window.matchMedia !== "function"
    ) {
      return;
    }
    const mql = window.matchMedia(TABLET_MEDIA_QUERY);
    const handleBreakpointChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        setOpen(false);
      }
    };
    mql.addEventListener("change", handleBreakpointChange);
    return () => mql.removeEventListener("change", handleBreakpointChange);
  }, [isControlled, setOpen]);

  const handleMobileSelect = (section: DailyWorkSection) => {
    setOpen(false);
    if (section === activeSection) {
      triggerRef.current?.focus({ preventScroll: true });
      return;
    }
    onSelectSection(section);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => {
        onFocusMainContent();
      });
    } else {
      onFocusMainContent();
    }
  };

  const dailyItems = items.filter((item) => item.group === "daily");
  const toolItems = items.filter((item) => item.group === "tools");

  const tabletNavItemClass = (isActive: boolean) =>
    isActive
      ? "sc5-focus-ring sc5-press sc5-raised-pill flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2 text-xs font-semibold text-[var(--sc5-accent-soft-ink)] transition-colors"
      : "sc5-focus-ring sc5-press flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-transparent px-2 text-xs font-medium text-[var(--sc5-text-secondary)] transition-colors hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]";

  return (
    <nav
      aria-label={copy.brand.sectionLabel}
      className="relative border-t border-[var(--sc5-border)] pt-2"
    >
      {/* Phone disclosure navigation (<768px) */}
      <div
        ref={disclosureRef}
        className="relative md:hidden"
        onBlur={(event) => {
          if (
            open &&
            event.relatedTarget instanceof Node &&
            disclosureRef.current &&
            !disclosureRef.current.contains(event.relatedTarget)
          ) {
            setOpen(false);
          }
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          data-sc5-compact-nav-trigger
          aria-expanded={open}
          aria-controls={DISCLOSURE_PANEL_ID}
          onClick={handleToggleOpen}
          className="sc5-focus-ring sc5-press sc5-raised-pill flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-surface)] px-3 py-2 text-left text-sm text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)]"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)]"
              style={{
                backgroundColor: activeItem.accentBg,
                color: activeItem.accentInk,
              }}
              aria-hidden="true"
            >
              <ActiveIcon className="h-3.5 w-3.5" />
            </span>
            <span className="min-w-0 truncate font-semibold text-[var(--sc5-text)]">
              {activeItem.label}
            </span>
            {fixtureLoaded && activeItem.badge > 0 ? (
              <span
                data-sc5-compact-trigger-badge
                className="shrink-0 rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-accent-soft-ink)]"
              >
                {activeItem.badge}
              </span>
            ) : null}
          </span>

          <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-[var(--sc5-text-muted)]">
            <span>Seções</span>
            <ChevronDown
              className={`sc5-chevron-rotate h-4 w-4 text-[var(--sc5-text-secondary)] ${
                open ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {open ? (
          <div
            id={DISCLOSURE_PANEL_ID}
            data-sc5-compact-nav-panel
            data-sc5-panel-placement={panelLayout.placement}
            data-sc5-panel-max-height={panelLayout.maxHeight}
            data-state="open"
            style={{
              ...(panelLayout.placement === "below"
                ? { top: `calc(100% + ${panelLayout.gap}px)` }
                : { bottom: `calc(100% + ${panelLayout.gap}px)` }),
              maxHeight: `${panelLayout.maxHeight}px`,
            }}
            className="sc5-popover-surface sc5-disclosure-panel absolute inset-x-0 z-40 overflow-y-auto overscroll-contain scroll-py-1.5 rounded-2xl p-2"
          >
            <div className="space-y-2">
              <div>
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
                  {copy.brand.sectionLabel}
                </p>
                <ul className="space-y-1">
                  {dailyItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          data-sc5-mobile-nav-option={item.id}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => handleMobileSelect(item.id)}
                          className={`sc5-focus-ring sc5-press flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-sm transition-colors ${
                            isActive
                              ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] font-semibold text-[var(--sc5-accent-soft-ink)]"
                              : "border-transparent font-medium text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`h-5 w-1 shrink-0 rounded-full ${
                                isActive
                                  ? "bg-[var(--sc5-accent)]"
                                  : "bg-transparent"
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)]"
                              style={{
                                backgroundColor: item.accentBg,
                                color: item.accentInk,
                              }}
                              aria-hidden="true"
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {fixtureLoaded && item.badge > 0 ? (
                              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-text)]">
                                {item.badge}
                              </span>
                            ) : null}
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-accent-soft-ink)]">
                                <Check
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Atual</span>
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="border-t border-[var(--sc5-border)] pt-2">
                <p className="px-2.5 py-1 text-[10px] font-semibold tracking-[0.1em] uppercase text-[var(--sc5-text-muted)]">
                  {copy.brand.academicToolsLabel}
                </p>
                <ul className="space-y-1">
                  {toolItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeSection === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          data-sc5-mobile-nav-option={item.id}
                          aria-current={isActive ? "page" : undefined}
                          onClick={() => handleMobileSelect(item.id)}
                          className={`sc5-focus-ring sc5-press flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left text-sm transition-colors ${
                            isActive
                              ? "sc5-raised-pill border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] font-semibold text-[var(--sc5-accent-soft-ink)]"
                              : "border-transparent font-medium text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-subtle)] hover:text-[var(--sc5-text)]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`h-5 w-1 shrink-0 rounded-full ${
                                isActive
                                  ? "bg-[var(--sc5-accent)]"
                                  : "bg-transparent"
                              }`}
                              aria-hidden="true"
                            />
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--sc5-border)]"
                              style={{
                                backgroundColor: item.accentBg,
                                color: item.accentInk,
                              }}
                              aria-hidden="true"
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            {fixtureLoaded && item.badge > 0 ? (
                              <span className="rounded-full bg-[var(--sc5-surface)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--sc5-text)]">
                                {item.badge}
                              </span>
                            ) : null}
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sc5-accent-soft-ink)]">
                                <Check
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>Atual</span>
                              </span>
                            ) : null}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Tablet inline 6-section navigation bar (768px..1279px) */}
      <div
        data-sc5-tablet-nav-list
        className="hidden md:grid md:grid-cols-6 md:gap-1.5"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              data-sc5-compact-nav-section={item.id}
              aria-current={isActive ? "page" : undefined}
              onClick={() => onSelectSection(item.id)}
              className={tabletNavItemClass(isActive)}
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                style={isActive ? { color: item.accentInk } : undefined}
                aria-hidden="true"
              />
              <span className="truncate">{item.label}</span>
              {fixtureLoaded &&
              (item.id === "assignments" || item.id === "assessments") &&
              item.badge > 0 ? (
                <span className="rounded-full bg-[var(--sc5-surface)] px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[var(--sc5-text)]">
                  {item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
