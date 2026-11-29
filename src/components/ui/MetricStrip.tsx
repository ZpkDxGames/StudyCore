import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface MetricStripItem {
  id: string;
  label: string;
  value: string | number;
  meta?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "accent" | "danger" | "success";
}

export interface MetricStripProps {
  items: readonly MetricStripItem[];
  ariaLabel?: string;
  className?: string;
}

const VALUE_TONE_CLASSES: Record<NonNullable<MetricStripItem["tone"]>, string> = {
  default: "text-[var(--text-primary)]",
  accent: "text-[var(--accent-text)]",
  danger: "text-[var(--status-danger-text)]",
  success: "text-[var(--status-success-text)]",
};

/**
 * Unified 4-cell metric container using hairline internal dividers to keep visual noise minimal.
 */
export function MetricStrip({
  items,
  ariaLabel = "Indicadores principais",
  className,
}: MetricStripProps) {
  return (
    <section aria-label={ariaLabel} className={className}>
      <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-[var(--shadow-xs)]">
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {items.map((item, index) => {
            const isLeftColMobile = index % 2 === 0;
            const isTopRowMobile = index < 2;

            return (
              <div
                key={item.id}
                className={cn(
                  "flex min-w-0 flex-col justify-between gap-2 px-4 py-3.5 sm:px-5 sm:py-4",
                  // Clean hairline grid dividers across breakpoints without double borders
                  !isLeftColMobile && "border-l border-[var(--border-hairline)]",
                  !isTopRowMobile && "border-t border-[var(--border-hairline)] lg:border-t-0",
                  index > 0 && "lg:border-l lg:border-[var(--border-hairline)]",
                )}
              >
                <div className="flex min-w-0 items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                  <span className="min-w-0 break-words text-xs font-medium leading-snug text-[var(--text-muted)]">
                    {item.label}
                  </span>
                  {item.icon ? (
                    <span className="mt-px shrink-0 text-[var(--text-muted)]" aria-hidden="true">
                      {item.icon}
                    </span>
                  ) : null}
                </div>
                <p
                  className={cn(
                    "break-words font-mono text-[clamp(1rem,5.625vw,1.5rem)] font-semibold leading-none tracking-tight tabular-nums sm:text-[26px]",
                    VALUE_TONE_CLASSES[item.tone ?? "default"],
                  )}
                >
                  {item.value}
                </p>
                {item.meta ? (
                  <div className="flex min-h-4 min-w-0 items-center text-xs text-[var(--text-muted)]">
                    <span className="min-w-0 break-words leading-snug">{item.meta}</span>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
