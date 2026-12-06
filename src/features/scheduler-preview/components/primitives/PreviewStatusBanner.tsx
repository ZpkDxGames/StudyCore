"use client";

import type { ReactNode } from "react";

export type PreviewStatusTone = "neutral" | "conflict" | "resolved";

export interface PreviewStatusBannerProps {
  readonly tone: PreviewStatusTone;
  readonly role?: "region";
  readonly ariaLabel?: string;
  readonly statusAttr?: string;
  readonly animated?: boolean;
  readonly compact?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

const TONE_CLASSES: Readonly<Record<PreviewStatusTone, string>> = {
  neutral:
    "border-[var(--sc5-border)] bg-[var(--sc5-surface)] text-[var(--sc5-text-secondary)]",
  conflict:
    "border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] text-[var(--sc5-conflict-ink)]",
  resolved:
    "border-[var(--sc5-resolved-border)] bg-[var(--sc5-resolved-surface)] text-[var(--sc5-resolved-ink)]",
};

/**
 * Reusable visual in-app status surface for Planejar feedback (opt-in, conflict,
 * resolved/undo, and clear week). Intentionally carries no aria-live or role="status"
 * so the single polite status live region in SchedulerPreviewApp remains the sole
 * screen-reader announcement channel (zero duplicate announcements, zero focus theft,
 * zero auto-dismissal, and stable min-h-[54px] slot height preventing reflow).
 */
export function PreviewStatusBanner({
  tone,
  role,
  ariaLabel,
  statusAttr,
  animated = false,
  compact = false,
  className = "",
  children,
}: PreviewStatusBannerProps) {
  const layoutClass = compact
    ? "rounded-xl border p-4"
    : "flex min-h-[54px] flex-col gap-2.5 rounded-2xl border px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between";

  const motionClass = animated ? "sc5-banner-motion" : "";

  if (compact && ariaLabel) {
    return (
      <section
        aria-label={ariaLabel}
        data-sc5-status-tone={tone}
        className={`${motionClass} ${layoutClass} ${TONE_CLASSES[tone]} ${className}`.trim()}
      >
        {children}
      </section>
    );
  }

  return (
    <div
      role={role}
      aria-label={ariaLabel}
      data-sc5-week-status={statusAttr}
      data-sc5-status-tone={tone}
      className={`${motionClass} ${layoutClass} ${TONE_CLASSES[tone]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
