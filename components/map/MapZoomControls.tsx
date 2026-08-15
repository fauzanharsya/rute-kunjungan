"use client";

import { cn } from "@/lib/utils";

export interface MapZoomControlsProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  className?: string;
}

export function MapZoomControls({
  onZoomIn,
  onZoomOut,
  className,
}: MapZoomControlsProps) {
  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-md",
        className,
      )}
    >
      <button
        type="button"
        onClick={onZoomIn}
        aria-label="Perbesar peta"
        className="flex h-11 w-11 items-center justify-center text-xl font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        +
      </button>
      <div className="h-px bg-border" aria-hidden />
      <button
        type="button"
        onClick={onZoomOut}
        aria-label="Perkecil peta"
        className="flex h-11 w-11 items-center justify-center text-xl font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        −
      </button>
    </div>
  );
}
