"use client";

import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

import { MapShell } from "@/components/map/MapShell";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

export interface LocationMapPreviewProps {
  latitude: number;
  longitude: number;
  className?: string;
}

export function LocationMapPreview({
  latitude,
  longitude,
  className,
}: LocationMapPreviewProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-border",
        className,
      )}
    >
      <MapShell
        center={[latitude, longitude]}
        zoom={17}
        className="h-full w-full border-0"
      >
        <LocationMarker latitude={latitude} longitude={longitude} />
      </MapShell>
      <div className="absolute bottom-2 left-2 right-2 rounded-md border border-border/50 bg-card/90 p-2 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden />
          <p className="font-mono text-xs text-foreground">
            {latitude.toFixed(4)}°, {longitude.toFixed(4)}°
          </p>
          <Badge
            variant="secondary"
            className="ml-auto shrink-0 bg-primary/10 text-primary"
          >
            PIN AKURAT
          </Badge>
        </div>
      </div>
    </div>
  );
}
