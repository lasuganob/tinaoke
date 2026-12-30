import { cn } from "@/lib/utils";
import { SINGER_COLORS, type SingerColorKey } from "@/config/theme";

export interface SingerBadgeProps {
  name: string;
  color: SingerColorKey;
  showInitial?: boolean;
  className?: string;
}

/**
 * Displays a singer's locked room name alongside their chosen color (UX11, UX17, UX34).
 * Name is always rendered as text so color is never the sole identity signal.
 */
export function SingerBadge({
  name,
  color,
  showInitial = false,
  className,
}: SingerBadgeProps) {
  const palette = SINGER_COLORS[color];
  const initial = name.trim().charAt(0).toUpperCase() || "?";

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-2 rounded-full border border-border bg-surface-elevated px-3 py-1 text-sm font-medium text-foreground",
        className,
      )}
    >
      {showInitial ? (
        <span
          aria-hidden="true"
          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
          style={{
            backgroundColor: palette.swatch,
            color: palette.textOnSwatch,
          }}
        >
          {initial}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: palette.swatch }}
        />
      )}
      <span className="truncate">{name}</span>
      <span className="sr-only">({palette.label})</span>
    </span>
  );
}
