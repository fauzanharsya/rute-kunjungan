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
  variant?: "rows" | "customer" | "history";
}

function CustomerCardSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-border bg-card p-4 shadow-[0px_1px_1px_rgba(0,0,0,0.05)]">
      <Skeleton className="h-12 w-12 shrink-0 rounded-full" />
      <div className="flex min-w-0 flex-1 flex-col">
        <Skeleton className="h-6 w-2/5" />
        <Skeleton className="mt-0.5 h-8 w-3/4" />
      </div>
    </div>
  );
}

function HistoryCardSkeleton() {
  return (
    <div className="flex items-start gap-4 rounded-xl border border-border bg-card p-4 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)]">
      <Skeleton className="h-16 w-16 shrink-0 rounded-lg border border-border" />
      <div className="flex min-w-0 flex-1 flex-col gap-2 pr-10">
        <Skeleton className="h-6 w-1/2" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-1">
            <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="flex items-center gap-1">
            <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-14" />
          </div>
          <div className="flex items-center gap-1">
            <Skeleton className="h-3 w-3 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-16" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoadingSkeleton({
  rows = 3,
  variant = "rows",
  className,
  ...props
}: LoadingSkeletonProps) {
  const safeRows = Math.max(1, rows);
  const containerClass =
    variant === "customer"
      ? "grid gap-3 md:grid-cols-2"
      : variant === "history"
        ? "grid gap-4 md:grid-cols-2"
        : "flex flex-col gap-3 px-4 py-4";
  return (
    <div
      className={cn(containerClass, className)}
      aria-busy="true"
      aria-live="polite"
      {...props}
    >
      {Array.from({ length: safeRows }).map((_, index) =>
        variant === "customer" ? (
          <CustomerCardSkeleton key={index} />
        ) : variant === "history" ? (
          <HistoryCardSkeleton key={index} />
        ) : (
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
        ),
      )}
    </div>
  );
}