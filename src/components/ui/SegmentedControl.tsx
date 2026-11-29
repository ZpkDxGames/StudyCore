import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedControlOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
  ariaLabel?: string;
}

export interface SegmentedControlProps<T extends string> {
  ariaLabel: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly SegmentedControlOption<T>[];
  size?: "sm" | "md";
  hideLabelsBelowSm?: boolean;
  className?: string;
}

export function SegmentedControl<T extends string>({
  ariaLabel,
  value,
  onChange,
  options,
  size = "sm",
  hideLabelsBelowSm = false,
  className,
}: SegmentedControlProps<T>) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-0.5",
        className,
      )}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.ariaLabel ?? option.label}
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex cursor-pointer items-center justify-center rounded-[5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
              size === "sm"
                ? hideLabelsBelowSm
                  ? "min-h-[34px] min-w-[34px] gap-1.5 px-2 text-xs sm:min-h-[30px] sm:min-w-0 sm:px-2.5"
                  : "min-h-[30px] gap-1.5 px-2.5 text-xs"
                : "min-h-[34px] gap-2 px-3 text-xs",
              selected
                ? "border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]"
                : "border border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]",
            )}
          >
            {option.icon ? (
              <span className="shrink-0" aria-hidden="true">
                {option.icon}
              </span>
            ) : null}
            <span className={cn(hideLabelsBelowSm && "hidden sm:inline")}>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
