"use client";

import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

export type PreviewButtonVariant =
  | "primary"
  | "soft"
  | "secondary"
  | "resolved"
  | "icon";

export type PreviewButtonSize = "md" | "sm";

export interface PreviewButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  readonly ref?: Ref<HTMLButtonElement>;
  readonly variant?: PreviewButtonVariant;
  readonly size?: PreviewButtonSize;
  readonly fullWidth?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
  readonly [dataAttr: `data-${string}`]: string | number | boolean | undefined;
}

const VARIANT_CLASSES: Readonly<Record<PreviewButtonVariant, string>> = {
  primary:
    "sc5-btn-primary border border-transparent bg-[var(--sc5-accent)] text-[var(--sc5-accent-ink)] hover:bg-[var(--sc5-accent-hover)] disabled:opacity-50",
  soft:
    "sc5-raised-pill border border-[var(--sc5-accent-soft-border)] bg-[var(--sc5-accent-soft)] text-[var(--sc5-accent-soft-ink)] hover:brightness-95 disabled:opacity-50",
  secondary:
    "sc5-raised-pill border border-[var(--sc5-border-strong)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-hover)] disabled:opacity-50",
  resolved:
    "sc5-raised-pill border border-[var(--sc5-resolved-border)] bg-[var(--sc5-surface)] text-[var(--sc5-text)] hover:bg-[var(--sc5-surface-subtle)] disabled:opacity-50",
  icon:
    "border border-[var(--sc5-border)] bg-[var(--sc5-surface-subtle)] text-[var(--sc5-text-secondary)] hover:bg-[var(--sc5-surface-hover)] hover:text-[var(--sc5-text)] disabled:opacity-45",
};

/**
 * Small reusable preview-scoped button primitive providing consistent semantic variants,
 * explicit rest/hover/focus/pressed/disabled states, and >=44px mobile touch targets.
 */
export function PreviewButton({
  ref,
  type = "button",
  variant = "secondary",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  ...rest
}: PreviewButtonProps) {
  const layoutClass =
    variant === "icon"
      ? size === "sm"
        ? "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full xl:h-9 xl:w-9"
        : "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
      : size === "sm"
        ? "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold xl:min-h-9"
        : "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold";

  const widthClass = fullWidth ? "w-full" : "";

  return (
    <button
      ref={ref}
      type={type}
      data-sc5-button-variant={variant}
      className={`sc5-focus-ring sc5-press disabled:pointer-events-none ${layoutClass} ${widthClass} ${VARIANT_CLASSES[variant]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
