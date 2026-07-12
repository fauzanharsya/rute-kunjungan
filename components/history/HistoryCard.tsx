"use client";

import { Users, MapPin, Clock, Trash2, Route } from "lucide-react";

import { cn } from "@/lib/utils";
import type { OptimizedRouteResult } from "@/types/domain";

export interface HistoryCardProps {
  entry: OptimizedRouteResult;
  onClick?: () => void;
  onDelete?: () => void;
  className?: string;
}

function formatDateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatDurationCompact(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} mnt`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes > 0 ? `${hours}j ${remainingMinutes} mnt` : `${hours}j`;
}

export function HistoryCard({
  entry,
  onClick,
  onDelete,
  className,
}: HistoryCardProps) {
  const customerCount = entry.orderedStops.filter(
    (s) => s.stopType === "customer",
  ).length;
  const dateLabel = formatDateLabel(entry.createdAt);

  return (
    <div
      className={cn(
        "relative flex w-full items-start gap-4 rounded-xl border border-border bg-card p-4 shadow-[0px_1px_2px_0px_rgba(0,0,0,0.05)] transition-colors",
        onClick && "cursor-pointer hover:bg-accent",
        className,
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={(e) => {
        if (onClick && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
    >
      <div
        className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-[#e4eae1]"
        aria-hidden
      >
        <Route className="h-6 w-6 text-primary/60" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 pr-10">
        <p className="text-base font-semibold text-foreground">
          {dateLabel}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div className="flex items-center gap-1">
            <Users className="h-3 w-3 text-muted-foreground" aria-hidden />
            <span className="text-xs text-muted-foreground">
              {customerCount} Pelanggan
            </span>
          </div>
          <div className="flex items-center gap-1">
            <MapPin className="h-3 w-3 text-muted-foreground" aria-hidden />
            <span className="text-xs text-muted-foreground">
              {(entry.estimate.totalDistanceMeters / 1000).toFixed(1)} km
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-muted-foreground" aria-hidden />
            <span className="text-xs text-muted-foreground">
              {formatDurationCompact(entry.estimate.totalDurationSeconds)}
            </span>
          </div>
        </div>
      </div>

      {onDelete ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          aria-label="Hapus riwayat"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-card text-muted-foreground shadow-[0px_1px_1px_rgba(0,0,0,0.05)] transition-colors hover:bg-destructive/10 hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}