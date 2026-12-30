import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface LoadingSkeletonProps {
  lines?: number;
  label?: string;
  className?: string;
}

export function LoadingSkeleton({
  lines = 3,
  label = "Loading content",
  className,
}: LoadingSkeletonProps) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cn("space-y-3", className)}
    >
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={cn(
            "h-4 animate-pulse rounded-md bg-surface-elevated",
            idx === lines - 1 ? "w-2/3" : "w-full",
          )}
        />
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export interface EmptyPanelProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyPanel({
  title,
  description,
  icon,
  action,
  className,
}: EmptyPanelProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface px-6 py-10 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="mb-3 flex size-11 items-center justify-center rounded-full bg-surface-elevated text-muted-foreground"
      >
        {icon ?? <Inbox className="size-5" />}
      </div>
      <h3 className="font-display text-base font-medium text-foreground">
        {title}
      </h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export interface ErrorPanelProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorPanel({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorPanelProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-destructive/40 bg-destructive/10 px-6 py-8 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="mb-3 flex size-11 items-center justify-center rounded-full bg-destructive/20 text-destructive"
      >
        <AlertCircle className="size-5" />
      </div>
      <h3 className="font-display text-base font-medium text-foreground">
        {title}
      </h3>
      <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{message}</p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          onClick={onRetry}
          className="mt-5 min-h-11 min-w-11"
        >
          <RefreshCw className="size-4" aria-hidden="true" />
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}
