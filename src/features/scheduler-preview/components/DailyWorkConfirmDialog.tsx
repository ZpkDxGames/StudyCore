"use client";

import * as AlertDialog from "@radix-ui/react-alert-dialog";
import type { SchedulerTheme } from "../types";

export function isVisibleFocusableElement(
  element: HTMLElement | null | undefined,
): element is HTMLElement {
  if (!element || !element.isConnected) {
    return false;
  }
  if (
    element.hasAttribute("disabled") ||
    element.getAttribute("aria-hidden") === "true" ||
    element.closest("[hidden]")
  ) {
    return false;
  }
  if (
    typeof window !== "undefined" &&
    typeof window.getComputedStyle === "function"
  ) {
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") {
      return false;
    }
  }
  return true;
}

export function resolveFirstVisibleFocusable(
  candidates: readonly (HTMLElement | null | undefined)[],
): HTMLElement | null {
  for (const candidate of candidates) {
    if (isVisibleFocusableElement(candidate)) {
      return candidate;
    }
  }
  return null;
}

export interface DailyWorkConfirmDialogProps {
  readonly open: boolean;
  readonly theme: SchedulerTheme;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly hideConfirmButton?: boolean;
  readonly secondaryActionLabel?: string;
  readonly onSecondaryAction?: () => void;
  readonly getReturnFocusTarget?: () => HTMLElement | null;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm?: () => void;
}

/**
 * Accessible destructive-action confirmation dialog built on @radix-ui/react-alert-dialog
 * and scoped inside the .sc5-root theme surface. Preserves safe initial focus on Cancel,
 * Tab containment, and deterministic focus restoration on Escape, Cancel, or Confirm.
 */
export function DailyWorkConfirmDialog({
  open,
  theme,
  title,
  description,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  hideConfirmButton = false,
  secondaryActionLabel,
  onSecondaryAction,
  getReturnFocusTarget,
  onOpenChange,
  onConfirm,
}: DailyWorkConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <div className="sc5-root" data-sc5-theme={theme}>
          <AlertDialog.Overlay className="sc5-sheet-overlay fixed inset-0 z-50 bg-slate-950/60" />
          <AlertDialog.Content
            onCloseAutoFocus={(event) => {
              const target = getReturnFocusTarget?.() ?? null;
              if (isVisibleFocusableElement(target)) {
                event.preventDefault();
                target.focus({ preventScroll: true });
              }
            }}
            className="sc5-panel fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 text-[var(--sc5-text)] focus:outline-none"
          >
            <AlertDialog.Title className="text-base font-semibold tracking-tight text-[var(--sc5-text)]">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-[var(--sc5-text-secondary)]">
              {description}
            </AlertDialog.Description>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <AlertDialog.Cancel asChild>
                <button
                  type="button"
                  className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)]"
                >
                  {cancelLabel}
                </button>
              </AlertDialog.Cancel>
              {secondaryActionLabel && onSecondaryAction ? (
                <button
                  type="button"
                  onClick={() => {
                    onSecondaryAction();
                    onOpenChange(false);
                  }}
                  className="sc5-focus-ring sc5-press sc5-btn-primary inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--sc5-accent)] px-4 py-2 text-sm font-semibold text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)]"
                >
                  {secondaryActionLabel}
                </button>
              ) : null}
              {!hideConfirmButton && onConfirm ? (
                <AlertDialog.Action asChild>
                  <button
                    type="button"
                    onClick={onConfirm}
                    className="sc5-focus-ring sc5-press inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--sc5-conflict-border)] bg-[var(--sc5-conflict-surface)] px-4 py-2 text-sm font-semibold text-[var(--sc5-conflict-heading)] hover:brightness-95"
                  >
                    {confirmLabel}
                  </button>
                </AlertDialog.Action>
              ) : null}
            </div>
          </AlertDialog.Content>
        </div>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
