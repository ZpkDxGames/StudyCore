"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isRootDetachedForCandidate } from "@/features/scheduler-preview/idb-preview/guard";
import { StudyCoreProvider } from "@/state";
import { AppShell } from "./AppShell";

const ISOLATED_PREVIEW_PREFIX = "/scheduler-preview";

/**
 * Keeps isolated preview routes (and "/" ONLY when the isolated 5.0 release
 * candidate root is configured) completely detached from legacy
 * StudyCoreProvider localStorage hydration and legacy AppShell styling, while
 * preserving /legado, all legacy deep links, and ordinary default builds
 * identically.
 */
export function RootShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isIsolatedPreview =
    pathname === ISOLATED_PREVIEW_PREFIX ||
    pathname?.startsWith(`${ISOLATED_PREVIEW_PREFIX}/`);
  const isCandidateRoot = pathname === "/" && isRootDetachedForCandidate();

  if (isIsolatedPreview || isCandidateRoot) {
    return <>{children}</>;
  }

  return (
    <StudyCoreProvider>
      <AppShell>{children}</AppShell>
    </StudyCoreProvider>
  );
}
