import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SectionHeader } from "./SectionHeader";

export interface ChartSurfaceProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

export function ChartSurface({
  title,
  description,
  meta,
  action,
  children,
  footer,
  className,
}: ChartSurfaceProps) {
  return (
    <section
      className={cn(
        "study-depth-panel overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-xs)]",
        className,
      )}
    >
      <SectionHeader title={title} description={description} meta={meta} action={action} />
      <div className="px-4 py-4 sm:px-5 sm:py-5">{children}</div>
      {footer ? (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-surface-subtle)]/50 px-4 py-2.5 text-xs text-[var(--text-muted)] sm:px-5">
          {footer}
        </div>
      ) : null}
    </section>
  );
}
