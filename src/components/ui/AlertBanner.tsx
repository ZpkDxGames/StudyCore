import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type AlertBannerVariant = "info" | "warning" | "danger" | "success";

export interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  role?: "alert" | "status" | "presentation";
  className?: string;
}

const VARIANT_CLASSES: Record<AlertBannerVariant, string> = {
  info: "border-[var(--accent-soft-border)] bg-[var(--accent-soft-bg)] text-[var(--accent-soft-text)]",
  warning:
    "border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] text-[var(--status-warning-text)]",
  danger:
    "border-[var(--status-danger-border)] bg-[var(--status-danger-bg)] text-[var(--status-danger-text)]",
  success:
    "border-[var(--status-success-border)] bg-[var(--status-success-bg)] text-[var(--status-success-text)]",
};

const VARIANT_ICONS: Record<AlertBannerVariant, typeof AlertTriangle> = {
  info: Info,
  warning: AlertTriangle,
  danger: XCircle,
  success: CheckCircle2,
};

export function AlertBanner({
  variant = "warning",
  title,
  description,
  actions,
  role = "alert",
  className,
}: AlertBannerProps) {
  const Icon = VARIANT_ICONS[variant];

  return (
    <div
      role={role}
      className={cn("study-notice study-enter rounded-xl border p-4 break-words", VARIANT_CLASSES[variant], className)}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 space-y-1 text-sm">
            <p className="font-semibold">{title}</p>
            {description ? <div className="text-xs leading-relaxed">{description}</div> : null}
          </div>
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}
