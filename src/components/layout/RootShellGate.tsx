"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { StudyCoreProvider } from "@/state";
import { AppShell } from "./AppShell";

const ISOLATED_PREVIEW_PREFIX = "/scheduler-preview";

/**
 * Keeps isolated preview routes completely detached from legacy StudyCoreProvider
 * localStorage hydration and legacy AppShell styling, while preserving legacy
 * routes identically.
 */
export function RootShellGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isIsolatedPreview =
    pathname === ISOLATED_PREVIEW_PREFIX ||
    pathname?.startsWith(`${ISOLATED_PREVIEW_PREFIX}/`);

  if (isIsolatedPreview) {
    return <>{children}</>;
  }

  return (
    <StudyCoreProvider>
      <AppShell>{children}</AppShell>
    </StudyCoreProvider>
  );
}
