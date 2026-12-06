"use client";

import type { ReactNode } from "react";
import type { SchedulerTheme } from "../types";
import { PreviewSheetSurface } from "./primitives/PreviewSheetSurface";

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
 * Accessible sheet using PreviewSheetSurface (Radix Dialog) for compact/intermediate
 * viewports. Handles Escape, focus trapping, scroll padding for sticky action footers,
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

  return (
    <PreviewSheetSurface
      open={open}
      theme={theme}
      title={title}
      description={description}
      hideDesktopClass={hideDesktopClass}
      hasStickyFooter={hasStickyFooter}
      getReturnFocusTarget={getReturnFocusTarget}
      onOpenChange={onOpenChange}
    >
      {children}
    </PreviewSheetSurface>
  );
}
