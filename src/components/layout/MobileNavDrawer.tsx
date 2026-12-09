"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import { BrandMark, useDialogFocusRestore } from "@/components/ui";
import { NavigationLinkItem } from "./NavigationItem";
import { getLegacyNavGroups, isLegacyNavItemActive } from "./navigation";

export interface MobileNavDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileNavDrawer({ open, onOpenChange }: MobileNavDrawerProps) {
  const selectedRoute = useRef(false);
  const pathname = usePathname();
  const handleCloseAutoFocus = useDialogFocusRestore(open);
  const navGroups = getLegacyNavGroups();

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="study-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] lg:hidden" />
        <Dialog.Content
          id="mobile-nav-drawer"
          onCloseAutoFocus={event => {
            if (selectedRoute.current) {
              selectedRoute.current = false;
              event.preventDefault();
              document.getElementById("main-content")?.focus();
            } else handleCloseAutoFocus(event);
          }}
          className="study-drawer fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-sidebar)] text-[var(--text-primary)] shadow-[var(--shadow-modal)] focus:outline-none lg:hidden"
        >
          <div className="flex h-[52px] items-center justify-between border-b border-[var(--border-subtle)] px-4">
            <Dialog.Title className="flex items-center">
              <BrandMark size="sm" showWordmark />
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              Navegação principal entre os módulos do StudyCore
            </Dialog.Description>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar menu de navegação"
                className="inline-flex h-11 w-11 -mr-2 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Navegação móvel">
            {navGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => (
                    <NavigationLinkItem
                      key={item.href}
                      item={item}
                      isActive={isLegacyNavItemActive(item.href, pathname)}
                      density="mobile"
                      onSelect={() => { selectedRoute.current = true; onOpenChange(false); }}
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
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
