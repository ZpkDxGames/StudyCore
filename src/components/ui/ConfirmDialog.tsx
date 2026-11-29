"use client";

import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "./Button";
import { useDialogFocusRestore } from "./useDialogFocusRestore";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  details?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: "primary" | "danger";
  hideConfirmButton?: boolean;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  onConfirm?: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  details,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  confirmVariant = "primary",
  hideConfirmButton = false,
  secondaryActionLabel,
  onSecondaryAction,
  onConfirm,
}: ConfirmDialogProps) {
  const handleCloseAutoFocus = useDialogFocusRestore(open);

  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="study-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <AlertDialog.Content
          onCloseAutoFocus={handleCloseAutoFocus}
          className="study-dialog study-modal-motion fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] p-5 text-[var(--text-primary)] shadow-[var(--shadow-modal)] focus:outline-none sm:p-6"
        >
          <div aria-hidden="true" className={confirmVariant === "danger" ? "study-confirm-symbol study-confirm-danger" : "study-confirm-symbol"}>
            {confirmVariant === "danger" ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-5" />}
          </div>
          <AlertDialog.Title className="text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
            {description}
          </AlertDialog.Description>
          {details ? <div className="mt-3">{details}</div> : null}
          <div className="mt-6 flex flex-wrap justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="outline">{cancelLabel}</Button>
            </AlertDialog.Cancel>
            {secondaryActionLabel && onSecondaryAction ? (
              <Button
                variant="secondary"
                onClick={() => {
                  onSecondaryAction();
                  onOpenChange(false);
                }}
              >
                {secondaryActionLabel}
              </Button>
            ) : null}
            {!hideConfirmButton && onConfirm ? (
              <AlertDialog.Action asChild>
                <Button variant={confirmVariant} onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </AlertDialog.Action>
            ) : null}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
