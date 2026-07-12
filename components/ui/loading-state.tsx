import * as React from "react";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export interface LoadingStateProps
  extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  description?: string;
}

export function LoadingState({
  label = "Memuat...",
  description,
  className,
  ...props
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-10 text-center",
        className,
      )}
      {...props}
    >
      <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden />
      <p className="mt-4 text-sm font-medium text-foreground">{label}</p>
      {description ? (
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}

export interface LoadingSkeletonProps
  extends React.HTMLAttributes<HTMLDivElement> {
  rows?: number;
}

export function LoadingSkeleton({
  rows = 3,
  className,
  ...props
}: LoadingSkeletonProps) {
  const safeRows = Math.max(1, rows);
  return (
    <div
      className={cn("flex flex-col gap-3 px-4 py-4", className)}
      aria-busy="true"
      aria-live="polite"
      {...props}
    >
      {Array.from({ length: safeRows }).map((_, index) => (
        <div
          key={index}
          className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-sm"
        >
          <Skeleton className="h-12 w-12 shrink-0 rounded-md" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}