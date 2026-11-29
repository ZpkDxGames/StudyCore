"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/ui";
import { NavigationLinkItem } from "./NavigationItem";
import { NAV_GROUPS } from "./navigation";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside
      aria-label="Menu principal"
      className="hidden lg:flex lg:w-[232px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-sidebar)] lg:text-[var(--text-primary)]"
    >
      <div className="flex h-[52px] items-center border-b border-[var(--border-subtle)] px-4">
        <Link
          href="/"
          className="flex min-w-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <BrandMark size="sm" showWordmark />
        </Link>
      </div>

      <nav
        className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4"
        aria-label="Módulos do StudyCore"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavigationLinkItem
                  key={item.href}
                  item={item}
                  isActive={pathname === item.href}
                  density="desktop"
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border-subtle)] px-4 py-3 text-[11px] text-[var(--text-muted)]">
        <span className="block font-medium text-[var(--text-secondary)]">
          Armazenamento local
        </span>
        <code className="font-mono text-[11px] text-[var(--text-muted)]">studycore:v1</code>
      </div>
    </aside>
  );
}
