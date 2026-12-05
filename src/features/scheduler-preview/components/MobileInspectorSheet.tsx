"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import type { SchedulerTheme } from "../types";

export interface MobileInspectorSheetProps {
  readonly open: boolean;
  readonly theme: SchedulerTheme;
  readonly title: string;
  readonly description: string;
  readonly desktopBreakpoint?: "lg" | "xl";
  readonly hasStickyFooter?: boolean;
  readonly getReturnFocusTarget: () => HTMLElement | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}

/**
 * Accessible sheet using Radix Dialog for compact/intermediate viewports.
 * Handles Escape, focus trapping, scroll padding for sticky action footers,
 * and explicit focus restoration back to the event or conflict trigger.
 */
export function MobileInspectorSheet({
  open,
  theme,
  title,
  description,
  desktopBreakpoint = "lg",
  hasStickyFooter = false,
  getReturnFocusTarget,
  onOpenChange,
  children,
}: MobileInspectorSheetProps) {
  const hideDesktopClass = desktopBreakpoint === "xl" ? "xl:hidden" : "lg:hidden";
  const bottomPadClass = hasStickyFooter ? "pb-0 sc5-sheet-scroll" : "pb-6";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <div className="sc5-root" data-sc5-theme={theme}>
          <Dialog.Overlay
            className={`sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60 ${hideDesktopClass}`}
          />
          <Dialog.Content
            onCloseAutoFocus={(event) => {
              const target = getReturnFocusTarget();
              if (target) {
                event.preventDefault();
                target.focus();
              }
            }}
            className={`sc5-sheet-content fixed inset-x-0 bottom-0 z-50 max-h-[86dvh] overflow-y-auto overscroll-contain rounded-t-2xl border-t border-[var(--sc5-border-strong)] bg-[var(--sc5-surface)] px-4 pt-3 text-[var(--sc5-text)] shadow-[var(--sc5-shadow-sheet)] focus:outline-none sm:mx-auto sm:max-w-xl sm:rounded-t-3xl sm:px-6 ${bottomPadClass} ${hideDesktopClass}`}
          >
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--sc5-border-strong)]"
            />
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            <Dialog.Description className="sr-only">
              {description}
            </Dialog.Description>
            {children}
          </Dialog.Content>
        </div>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
