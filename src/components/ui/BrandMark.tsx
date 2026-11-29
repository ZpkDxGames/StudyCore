import { cn } from "@/lib/utils";

export type BrandMarkSize = "sm" | "md" | "lg";

const FRAME_CLASSES: Record<BrandMarkSize, string> = {
  sm: "h-7 w-7 rounded-md",
  md: "h-8 w-8 rounded-lg",
  lg: "h-10 w-10 rounded-lg",
};

const SVG_CLASSES: Record<BrandMarkSize, string> = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
};

export interface StudyCoreMarkProps {
  className?: string;
}

/**
 * Bespoke geometric mark representing StudyCore: faceted outer structure enclosing an active core prism.
 */
export function StudyCoreMark({ className }: StudyCoreMarkProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("h-5 w-5", className)}
    >
      <path
        d="M12 2.5L20 7.1V16.9L12 21.5L4 16.9V7.1L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M12 7.25L16.1 9.625V14.375L12 16.75L7.9 14.375V9.625L12 7.25Z"
        fill="#4F46E5"
      />
      <path
        d="M12 7.25L16.1 9.625L12 12L7.9 9.625L12 7.25Z"
        fill="#A5B4FC"
      />
    </svg>
  );
}

export interface BrandMarkProps {
  size?: BrandMarkSize;
  showWordmark?: boolean;
  subtitle?: string;
  className?: string;
}

export function BrandMark({
  size = "sm",
  showWordmark = false,
  subtitle,
  className,
}: BrandMarkProps) {
  return (
    <div className={cn("flex min-w-0 items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center border border-[#27272A] bg-[#09090B] text-[#FAFAFA] shadow-[var(--shadow-xs)]",
          FRAME_CLASSES[size],
        )}
      >
        <StudyCoreMark className={SVG_CLASSES[size]} />
      </div>
      {showWordmark ? (
        <div className="min-w-0">
          <span className="block truncate text-sm font-semibold tracking-tight text-[var(--text-primary)]">
            StudyCore
          </span>
          {subtitle ? (
            <span className="block truncate text-[11px] leading-tight text-[var(--text-muted)]">
              {subtitle}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
