"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { useDialogFocusRestore } from "./useDialogFocusRestore";

export interface ModalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  restoreFocusTo?: HTMLElement | null | (() => HTMLElement | null);
  children: ReactNode;
  onOpenAutoFocus?: (event: Event) => void;
}

export function ModalDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  onOpenAutoFocus,
  restoreFocusTo,
}: ModalDialogProps) {
  const handleCloseAutoFocus = useDialogFocusRestore(open);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="study-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <Dialog.Content
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={event => {
            const target = typeof restoreFocusTo === "function" ? restoreFocusTo() : restoreFocusTo;
            if (target?.isConnected) {
              event.preventDefault();
              target.focus();
            } else handleCloseAutoFocus(event);
          }}
          className="study-dialog study-modal-motion fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-5 text-[var(--text-primary)] shadow-[var(--shadow-modal)] focus:outline-none sm:p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Fechar janela"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>
          <div className="mt-4">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
