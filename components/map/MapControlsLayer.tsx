"use client";

import { Focus } from "lucide-react";

import { cn } from "@/lib/utils";
import {
  MAP_CONTROL_BUTTON_CLASS,
  MAP_CONTROL_GROUP_CLASS,
} from "@/components/map/MapZoomControls";

export interface MapControlsLayerProps {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
  locateDisabled?: boolean;
  recenterState?: "active" | "inactive" | "recentering";
  recenterLabel?: string;
  recenterLoading?: boolean;
  className?: string;
}

export function MapControlsLayer({
  onZoomIn,
  onZoomOut,
  onLocate,
  locateDisabled = false,
  recenterState = "inactive",
  recenterLabel = "Pusatkan peta ke titik terpilih",
  recenterLoading = false,
  className,
}: MapControlsLayerProps) {
  return (
    <div
      data-map-controls-layer
      className={cn(
        "absolute left-3 bottom-[calc(var(--sheet-height,50dvh)+14px)] z-[1000]",
        "opacity-[var(--sheet-controls-opacity,1)]",
        "[pointer-events:var(--sheet-controls-pointer,auto)]",
        "[transition:var(--sheet-controls-transition,none)]",
        "md:bottom-48 md:opacity-100 md:pointer-events-auto md:[transition:none]",
        className,
      )}
    >
      <div className="flex flex-col gap-2">
        <div className={MAP_CONTROL_GROUP_CLASS}>
          <button
            type="button"
            onClick={onLocate}
            disabled={
              locateDisabled || recenterLoading || recenterState === "recentering"
            }
            aria-label={recenterLabel}
            aria-pressed={recenterState === "active"}
            aria-busy={recenterLoading || recenterState === "recentering"}
            className={cn(
              MAP_CONTROL_BUTTON_CLASS,
              recenterState === "active"
                ? "text-primary"
                : "text-muted-foreground",
              "disabled:cursor-not-allowed disabled:opacity-50",
            )}
          >
            <Focus className="h-5 w-5 [&_circle]:fill-current" aria-hidden />
          </button>
        </div>
        <div className={MAP_CONTROL_GROUP_CLASS}>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Perbesar peta"
            className={MAP_CONTROL_BUTTON_CLASS}
          >
            +
          </button>
          <div className="h-px bg-border" aria-hidden />
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Perkecil peta"
            className={MAP_CONTROL_BUTTON_CLASS}
          >
            −
          </button>
        </div>
      </div>
    </div>
  );
}
