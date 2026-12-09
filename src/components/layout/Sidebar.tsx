"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/ui";
import { getLegacyHomeHref } from "@/features/scheduler-preview/idb-preview/guard";
import { NavigationLinkItem } from "./NavigationItem";
import { getLegacyNavGroups, isLegacyNavItemActive } from "./navigation";

export function Sidebar() {
  const pathname = usePathname();
  const legacyHomeHref = getLegacyHomeHref();
  const navGroups = getLegacyNavGroups();

  return (
    <aside
      aria-label="Menu principal"
      className="study-sidebar hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-[218px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-sidebar)] lg:text-[var(--text-primary)]"
    >
      <div className="flex h-16 items-center border-b border-[var(--border-subtle)] px-4">
        <Link
          href={legacyHomeHref}
          className="flex min-w-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
        >
          <BrandMark size="sm" showWordmark />
        </Link>
      </div>

      <nav
        className="flex-1 space-y-6 overflow-y-auto px-3 py-5"
        aria-label="Módulos do StudyCore"
      >
        {navGroups.map((group) => (
          <div key={group.title} className="space-y-1">
            <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {group.title}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavigationLinkItem
                  key={item.href}
                  item={item}
                  isActive={isLegacyNavItemActive(item.href, pathname)}
                  density="desktop"
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="study-local-status mx-3 mb-4 rounded-xl border border-[var(--border-subtle)] px-3 py-3 text-[11px] text-[var(--text-muted)]">
        <span className="block font-medium text-[var(--text-secondary)]">
          Armazenamento local
        </span>
        <span className="mt-0.5 block">Neste navegador</span>
      </div>
    </aside>
  );
}
