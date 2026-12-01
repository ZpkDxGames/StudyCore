"use client";

import { useState, type ReactNode } from "react";
import { ActionHost } from "./QuickCreate";
import { Header } from "./Header";
import { MobileNavDrawer } from "./MobileNavDrawer";
import { Sidebar } from "./Sidebar";
import { SkipLink } from "./SkipLink";
import { StorageStatusBanner } from "./StorageStatusBanner";
import { ThemeEffect } from "./ThemeEffect";

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="study-workspace flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <SkipLink />
      <ThemeEffect />
      <Sidebar />
      <MobileNavDrawer open={mobileNavOpen} onOpenChange={setMobileNavOpen} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          mobileNavOpen={mobileNavOpen}
          onOpenMobileNav={() => setMobileNavOpen(true)}
        />
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1560px] flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 xl:px-10 focus:outline-none"
        >
          <ActionHost />
          <StorageStatusBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
