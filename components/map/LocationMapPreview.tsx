"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

import { MapShell } from "@/components/map/MapShell";
import { MapZoomControls } from "@/components/map/MapZoomControls";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

const MapController = dynamic(
  () =>
    import("@/components/map/MapController").then((m) => m.MapController),
  { ssr: false },
);

export interface LocationMapPreviewProps {
  latitude: number;
  longitude: number;
  label?: string;
  address?: string;
  className?: string;
}

export function LocationMapPreview({
  latitude,
  longitude,
  label,
  address,
  className,
}: LocationMapPreviewProps) {
  const mapRef = React.useRef<LeafletMapLike | null>(null);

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
        zoomControl={false}
        className="h-full w-full border-0"
      >
        <MapController onMapReady={(map) => { mapRef.current = map; }} />
        <LocationMarker latitude={latitude} longitude={longitude} />
      </MapShell>
      <MapZoomControls
        onZoomIn={() => mapRef.current?.zoomIn()}
        onZoomOut={() => mapRef.current?.zoomOut()}
        className="absolute left-3 top-3 z-[1000]"
      />
      <div className="absolute bottom-2 left-2 right-2 rounded-md border border-border/50 bg-card/90 p-2 backdrop-blur-sm">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            {label ? (
              <p className="truncate text-sm font-medium text-foreground">{label}</p>
            ) : null}
            {address ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{address}</p>
            ) : null}
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              {latitude.toFixed(4)}°, {longitude.toFixed(4)}°
            </p>
          </div>
          <Badge
            variant="secondary"
            className="shrink-0 bg-primary/10 text-primary"
          >
            PIN AKURAT
          </Badge>
        </div>
      </div>
    </div>
  );
}

interface LeafletMapLike {
  zoomIn: () => void;
  zoomOut: () => void;
}
