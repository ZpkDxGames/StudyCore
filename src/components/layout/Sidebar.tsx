"use client";

import { GraduationCap } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "./navigation";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Menu principal"
      className="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-sidebar)] lg:text-[var(--text-primary)]"
    >
      <div className="flex h-14 items-center gap-2.5 border-b border-[var(--border-subtle)] px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white shadow-[var(--shadow-xs)]">
          <GraduationCap className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <span className="block text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            StudyCore
          </span>
          <span className="block text-[11px] text-[var(--text-muted)]">
            Organização Acadêmica
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4" aria-label="Módulos do StudyCore">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
                      isActive
                        ? "bg-[var(--accent-soft-bg)] font-semibold text-[var(--accent-soft-text)]"
                        : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]",
                    )}
                  >
                    {isActive ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 bottom-1.5 left-0 w-[3px] rounded-r bg-[var(--accent-primary)]"
                      />
                    ) : null}
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border-subtle)] px-4 pt-3 pb-14 text-[11px] text-[var(--text-muted)]">
        Armazenamento local-first (<code>studycore:v1</code>)
      </div>
    </aside>
  );
}
