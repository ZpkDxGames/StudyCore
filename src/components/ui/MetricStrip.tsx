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
 * Compact metrics with a semantic tone and an optional default accent.
 */
export function MetricStrip({
  items,
  ariaLabel = "Indicadores principais",
  className,
}: MetricStripProps) {
  return (
    <section aria-label={ariaLabel} className={className}>
      <div className="study-metric-shell">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {items.map((item) => (
              <div
                key={item.id}
                data-tone={item.tone ?? "default"}
                className="study-metric flex min-w-0 flex-col justify-between gap-2 p-3 sm:p-4"
              >
                <div className="flex min-w-0 items-start justify-between gap-1.5 sm:items-center sm:gap-2">
                  <span className="min-w-0 break-words text-xs font-medium leading-snug text-[var(--text-muted)]">
                    {item.label}
                  </span>
                  {item.icon ? (
                    <span className="study-metric-icon grid size-6 shrink-0 place-items-center rounded-lg sm:size-8" aria-hidden="true">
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
          ))}
        </div>
      </div>
    </section>
  );
}
