import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Loader2,
  WifiOff,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type StatusPillState =
  | "connected"
  | "reconnecting"
  | "disconnected"
  | "pending"
  | "idle"
  | "error";

export interface StatusPillProps {
  state: StatusPillState;
  label?: string;
  className?: string;
}

const STATUS_META: Record<
  StatusPillState,
  {
    defaultLabel: string;
    classes: string;
    dotClasses: string;
    Icon: typeof CheckCircle2;
    spin?: boolean;
  }
> = {
  connected: {
    defaultLabel: "Connected",
    classes: "border-success/30 bg-success/10 text-success",
    dotClasses: "bg-success",
    Icon: CheckCircle2,
  },
  reconnecting: {
    defaultLabel: "Reconnecting",
    classes: "border-warning/30 bg-warning/10 text-warning",
    dotClasses: "bg-warning",
    Icon: Loader2,
    spin: true,
  },
  disconnected: {
    defaultLabel: "Disconnected",
    classes: "border-border bg-surface-elevated text-muted-foreground",
    dotClasses: "bg-muted-foreground",
    Icon: WifiOff,
  },
  pending: {
    defaultLabel: "Pending",
    classes: "border-primary/40 bg-primary/15 text-focus-ring",
    dotClasses: "bg-primary",
    Icon: Loader2,
    spin: true,
  },
  idle: {
    defaultLabel: "Idle",
    classes: "border-border bg-surface text-muted-foreground",
    dotClasses: "bg-muted-foreground",
    Icon: Clock,
  },
  error: {
    defaultLabel: "Error",
    classes: "border-destructive/40 bg-destructive/15 text-destructive",
    dotClasses: "bg-destructive",
    Icon: AlertCircle,
  },
};

/**
 * Truthful connectivity or action status indicator using text + icon + color.
 */
export function StatusPill({ state, label, className }: StatusPillProps) {
  const { defaultLabel, classes, Icon, spin } = STATUS_META[state];

  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
        classes,
        className,
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn("size-3.5 shrink-0", spin && "animate-spin")}
      />
      <span>{label ?? defaultLabel}</span>
    </span>
  );
}
