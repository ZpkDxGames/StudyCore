import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-6 py-10 text-center shadow-[var(--shadow-xs)]",
        className,
      )}
    >
      {icon ? (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] text-[var(--accent-text)]">
          {icon}
        </div>
      ) : null}
      <h2 className="text-sm font-semibold tracking-tight text-[var(--text-primary)]">{title}</h2>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {action ? (
        <div className="mt-5 flex flex-wrap justify-center gap-2.5">{action}</div>
      ) : null}
    </div>
  );
}
