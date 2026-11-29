"use client";

import { useCallback, useEffect, useRef } from "react";

const INTERACTIVE_TRIGGER_SELECTOR =
  'button, a[href], input, select, textarea, [role="button"], [tabindex]:not([tabindex="-1"])';

function resolveTriggerElement(target: EventTarget | null): HTMLElement | null {
  if (!(target instanceof Element)) {
    return null;
  }
  const candidate = target.closest(INTERACTIVE_TRIGGER_SELECTOR);
  return candidate instanceof HTMLElement ? candidate : null;
}

/**
 * Tracks the last interactive trigger element prior to a dialog opening so that
 * closing the dialog restores focus cleanly for both keyboard and pointer users.
 */
export function useDialogFocusRestore(open: boolean) {
  const triggerRef = useRef<HTMLElement | null>(null);
  const isOpenRef = useRef(open);

  useEffect(() => {
    isOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    const captureTrigger = (event: Event) => {
      if (isOpenRef.current) {
        return;
      }
      const resolved = resolveTriggerElement(event.target);
      if (resolved && !resolved.closest('[role="dialog"], [role="alertdialog"]')) {
        triggerRef.current = resolved;
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        captureTrigger(event);
      }
    };

    document.addEventListener("pointerdown", captureTrigger, true);
    document.addEventListener("click", captureTrigger, true);
    document.addEventListener("focusin", captureTrigger, true);
    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("pointerdown", captureTrigger, true);
      document.removeEventListener("click", captureTrigger, true);
      document.removeEventListener("focusin", captureTrigger, true);
      document.removeEventListener("keydown", handleKeyDown, true);
    };
  }, []);

  return useCallback((event: Event) => {
    const trigger = triggerRef.current;
    if (trigger && trigger.isConnected) {
      event.preventDefault();
      trigger.focus();
      return;
    }

    const mainContent = document.getElementById("main-content");
    if (mainContent instanceof HTMLElement) {
      event.preventDefault();
      mainContent.focus();
    }
  }, []);
}
