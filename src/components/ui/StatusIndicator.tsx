import { cn } from "@/lib/utils";

export type StatusIndicatorVariant =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "archived";

const DOT_CLASSES: Record<StatusIndicatorVariant, string> = {
  neutral: "bg-[var(--text-muted)]",
  accent: "bg-[var(--accent-text)]",
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  archived: "bg-[var(--border-strong)]",
};

const TEXT_CLASSES: Record<StatusIndicatorVariant, string> = {
  neutral: "text-[var(--text-muted)]",
  accent: "text-[var(--accent-soft-text)]",
  success: "text-[var(--status-success-text)]",
  warning: "text-[var(--status-warning-text)]",
  danger: "text-[var(--status-danger-text)]",
  archived: "text-[var(--text-secondary)]",
};

export interface StatusIndicatorProps {
  variant?: StatusIndicatorVariant;
  label: string;
  className?: string;
}

export function StatusIndicator({
  variant = "neutral",
  label,
  className,
}: StatusIndicatorProps) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", className)}>
      <span
        aria-hidden="true"
        className={cn("inline-block h-1.5 w-1.5 shrink-0 rounded-full", DOT_CLASSES[variant])}
      />
      <span className={TEXT_CLASSES[variant]}>{label}</span>
    </span>
  );
}
