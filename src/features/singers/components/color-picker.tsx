"use client";

import { Check } from "lucide-react";
import { SINGER_COLOR_LIST, type SingerColorKey } from "@/config/theme";
import { cn } from "@/lib/utils";

export interface ColorPickerProps {
  name?: string;
  value: SingerColorKey;
  onChange: (next: SingerColorKey) => void;
  disabled?: boolean;
}

/**
 * Accessible 12-color singer palette picker (UX17, UX34, P08).
 * Color names are explicitly labeled and shared colors are permitted.
 */
export function ColorPicker({
  name = "colorKey",
  value,
  onChange,
  disabled = false,
}: ColorPickerProps) {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="text-sm font-medium text-foreground">
        Choose your color
      </legend>
      <p className="text-xs text-muted-foreground">
        Shared colors are allowed — your singer name is always shown beside it.
      </p>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {SINGER_COLOR_LIST.map((option) => {
          const selected = value === option.key;
          return (
            <button
              key={option.key}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.key)}
              disabled={disabled}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-lg border px-2.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-60",
                selected
                  ? "border-focus-ring bg-surface-elevated text-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-muted-foreground hover:text-foreground",
              )}
            >
              <span
                aria-hidden="true"
                className="flex size-5 shrink-0 items-center justify-center rounded-full"
                style={{
                  backgroundColor: option.swatch,
                  color: option.textOnSwatch,
                }}
              >
                {selected ? <Check className="size-3.5 stroke-[3]" /> : null}
              </span>
              <span className="truncate">{option.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
