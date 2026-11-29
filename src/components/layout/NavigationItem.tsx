"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { NavigationItem as NavigationItemConfig } from "./navigation";

export interface NavigationLinkItemProps {
  item: NavigationItemConfig;
  isActive: boolean;
  density?: "desktop" | "mobile";
  onSelect?: () => void;
}

export function NavigationLinkItem({
  item,
  isActive,
  density = "desktop",
  onSelect,
}: NavigationLinkItemProps) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      aria-current={isActive ? "page" : undefined}
      onClick={onSelect}
      className={cn(
        "study-nav-link group relative flex items-center gap-2.5 rounded-lg px-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
        density === "desktop" ? "min-h-10 text-[13px]" : "min-h-[44px] px-3 text-sm",
        isActive
          ? "bg-[var(--bg-surface-hover)] font-medium text-[var(--text-primary)]"
          : "font-normal text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]/70 hover:text-[var(--text-primary)]",
      )}
    >
      {isActive ? (
        <span
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-0 w-[2px] rounded-r bg-[var(--accent-text)]"
        />
      ) : null}
      <Icon
        className={cn(
          "h-4 w-4 shrink-0 transition-colors duration-150",
          isActive
            ? "text-[var(--accent-text)]"
            : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]",
        )}
        aria-hidden="true"
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}
