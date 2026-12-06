"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import type { SchedulerTheme } from "../../types";
import { isVisibleFocusableElement } from "../DailyWorkConfirmDialog";

export interface PreviewSheetSurfaceProps {
  readonly open: boolean;
  readonly theme: SchedulerTheme;
  readonly title: string;
  readonly description: string;
  readonly hideDesktopClass: string;
  readonly hasStickyFooter?: boolean;
  readonly getReturnFocusTarget: () => HTMLElement | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly children: ReactNode;
}

function isBodyOrDocumentFocus(active: Element | null): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return (
    active === null ||
    active === document.body ||
    active === document.documentElement ||
    !active.isConnected
  );
}

/**
 * Mounted inside Dialog.Content so its cleanup runs at the exact moment Radix Presence
 * finishes unmounting the sheet from the DOM (never prematurely on Render 1 while exit
 * animation or Presence transition is still active).
 */
function SheetUnmountFocusGuard({
  onContentUnmount,
}: {
  readonly onContentUnmount: () => void;
}) {
  useEffect(() => {
    return () => {
      onContentUnmount();
    };
  }, [onContentUnmount]);

  return null;
}

/**
 * Reusable preview-scoped bottom-sheet primitive built on @radix-ui/react-dialog.
 * Preserves Radix focus trap, Escape dismissal, theme-scoped portal tokens (Claro/Escuro/OLED),
 * layered depth, scroll padding for sticky action footers, and reliable focus restoration on
 * actual Dialog.Content unmount and Radix's onCloseAutoFocus lifecycle without stealing focus
 * from another connected element the user intentionally focused.
 */
export function PreviewSheetSurface({
  open,
  theme,
  title,
  description,
  hideDesktopClass,
  hasStickyFooter = false,
  getReturnFocusTarget,
  onOpenChange,
  children,
}: PreviewSheetSurfaceProps) {
  const bottomPadClass = hasStickyFooter ? "pb-0 sc5-sheet-scroll" : "pb-6";
  const contentRef = useRef<HTMLDivElement | null>(null);
  const lastRestoredTargetRef = useRef<HTMLElement | null>(null);
  const getReturnFocusTargetRef = useRef(getReturnFocusTarget);

  useLayoutEffect(() => {
    getReturnFocusTargetRef.current = getReturnFocusTarget;
  });

  const handleContentUnmount = useCallback(() => {
    if (typeof document === "undefined") {
      return;
    }
    // Recover focus only if dismissal left focus orphaned on BODY/document before FocusScope settles
    if (!isBodyOrDocumentFocus(document.activeElement)) {
      return;
    }
    const target = getReturnFocusTargetRef.current();
    if (isVisibleFocusableElement(target)) {
      lastRestoredTargetRef.current = target;
      target.focus({ preventScroll: true });
    }
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <div className="sc5-root" data-sc5-theme={theme}>
          <Dialog.Overlay
            data-sc5-sheet-overlay
            className={`sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60 ${hideDesktopClass}`}
          />
          <Dialog.Content
            ref={contentRef}
            data-sc5-sheet-surface
            onCloseAutoFocus={(event) => {
              // Always prevent Radix from falling back to a stale/unmounted trigger (which drops to BODY).
              event.preventDefault();

              const active =
                typeof document !== "undefined" ? document.activeElement : null;
              const focusStillOrphanedOrInsideSheet =
                isBodyOrDocumentFocus(active) ||
                (active !== null && Boolean(contentRef.current?.contains(active)));

              if (
                !focusStillOrphanedOrInsideSheet &&
                active !== lastRestoredTargetRef.current
              ) {
                // User intentionally focused another connected live control outside the sheet.
                return;
              }

              const target = getReturnFocusTargetRef.current();
              if (isVisibleFocusableElement(target)) {
                lastRestoredTargetRef.current = target;
                if (active !== target) {
                  target.focus({ preventScroll: true });
                }
              }
            }}
            className={`sc5-sheet-content sc5-sheet-surface fixed inset-x-0 bottom-0 z-50 max-h-[86dvh] overflow-y-auto overscroll-contain rounded-t-2xl border-t border-[var(--sc5-border-strong)] px-4 pt-3 text-[var(--sc5-text)] shadow-[var(--sc5-shadow-sheet)] focus:outline-none sm:mx-auto sm:max-w-xl sm:rounded-t-3xl sm:px-6 ${bottomPadClass} ${hideDesktopClass}`}
          >
            <SheetUnmountFocusGuard onContentUnmount={handleContentUnmount} />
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
