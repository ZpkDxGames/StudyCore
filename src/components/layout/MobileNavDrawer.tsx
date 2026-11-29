"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { GraduationCap, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useDialogFocusRestore } from "@/components/ui";
import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "./navigation";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileNavDrawer({ open, onOpenChange }: MobileNavDrawerProps) {
  const pathname = usePathname();
  const handleCloseAutoFocus = useDialogFocusRestore(open);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] lg:hidden" />
        <Dialog.Content
          id="mobile-nav-drawer"
          onCloseAutoFocus={handleCloseAutoFocus}
          className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-primary)] shadow-[var(--shadow-modal)] focus:outline-none lg:hidden"
        >
          <div className="flex h-14 items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--accent-primary)] text-white">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
              </div>
              <Dialog.Title className="text-sm font-semibold text-[var(--text-primary)]">
                StudyCore
              </Dialog.Title>
            </div>
            <Dialog.Description className="sr-only">
              Navegação principal entre os módulos do StudyCore
            </Dialog.Description>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar menu de navegação"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Navegação móvel">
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
                        onClick={() => onOpenChange(false)}
                        className={cn(
                          "relative flex items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]",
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
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
