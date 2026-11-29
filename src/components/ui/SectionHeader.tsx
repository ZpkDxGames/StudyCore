import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  title: string;
  description?: string;
  meta?: ReactNode;
  action?: ReactNode;
  headingLevel?: "h2" | "h3";
  className?: string;
}

export function SectionHeader({
  title,
  description,
  meta,
  action,
  headingLevel = "h2",
  className,
}: SectionHeaderProps) {
  const Heading = headingLevel;

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3.5 sm:px-5",
        className,
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <Heading className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </Heading>
          {meta ? (
            <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">
              {meta}
            </span>
          ) : null}
        </div>
        {description ? (
          <p className="text-xs leading-relaxed text-[var(--text-muted)]">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
