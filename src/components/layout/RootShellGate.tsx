"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isRootDetachedForCandidate } from "@/features/scheduler-preview/idb-preview/guard";
import { StudyCoreProvider } from "@/state";
import { AppShell } from "./AppShell";

const ISOLATED_PREVIEW_PREFIX = "/scheduler-preview";

/**
 * Keeps the StudyCore 5.0 home and both demo/review routes detached from
 * the legacy localStorage provider and shell. The explicit /legado entry,
 * existing legacy deep links, and an explicitly disabled 5.0 root retain
 * the legacy provider.
 */
export function RootShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isIsolatedPreview =
    pathname === ISOLATED_PREVIEW_PREFIX ||
    pathname?.startsWith(`${ISOLATED_PREVIEW_PREFIX}/`);
  const isDetachedHome = pathname === "/" && isRootDetachedForCandidate();

  if (isIsolatedPreview || isDetachedHome) {
    return <>{children}</>;
  }

  return (
    <StudyCoreProvider>
      <AppShell>{children}</AppShell>
    </StudyCoreProvider>
  );
}
