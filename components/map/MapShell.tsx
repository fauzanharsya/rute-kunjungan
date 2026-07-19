"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Leaflet is browser-only (touches `window` on import). The actual map renderer
 * is loaded via `next/dynamic` with `ssr: false`, so leaflet, react-leaflet, and
 * its CSS never execute during SSR. Consumers can safely render <MapShell> from
 * Server Components; only the client bundle loads the map.
 *
 * Set `preview` to render the Figma map-preview placeholder (no tiles, no
 * leaflet) for detail/edit screens that only need a static map thumbnail.
 */

const MapCanvas = dynamic(
  () => import("@/components/map/MapCanvas").then((m) => m.MapCanvas),
  {
    ssr: false,
    loading: () => <MapPlaceholder />,
  },
);

export interface MapShellProps {
  /** Rendered client-side only (leaflet). */
  center?: [number, number];
  zoom?: number;
  className?: string;
  /** Marker / overlay children forwarded into the leaflet MapContainer. */
  children?: React.ReactNode;
  scrollWheelZoom?: boolean;
  zoomControl?: boolean;
  /** Render the static Figma map-preview placeholder instead of a live map. */
  preview?: boolean;
  /** Optional label shown under the pin in preview mode. */
  previewLabel?: string;
}

export function MapShell({
  center,
  zoom,
  className,
  children,
  scrollWheelZoom = false,
  zoomControl = true,
  preview = false,
  previewLabel,
}: MapShellProps) {
  if (preview) {
    return (
      <MapPlaceholder className={className} label={previewLabel} interactive />
    );
  }

  if (!center) {
    return <MapPlaceholder className={className} />;
  }

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden rounded-lg border border-border bg-card",
        className,
      )}
    >
      <MapCanvas
        center={center}
        zoom={zoom}
        scrollWheelZoom={scrollWheelZoom}
        zoomControl={zoomControl}
        className="h-full w-full"
      >
        {children}
      </MapCanvas>
    </div>
  );
}

export interface MapPlaceholderProps {
  className?: string;
  label?: string;
  interactive?: boolean;
}

export function MapPlaceholder({
  className,
  label,
  interactive = false,
}: MapPlaceholderProps) {
  return (
    <div
      role={interactive ? undefined : "img"}
      aria-label={label ?? "Pratinjau peta"}
      className={cn(
        "flex flex-col items-center justify-center gap-2 rounded-lg bg-[#eaefe7] text-primary/60",
        interactive && "cursor-default",
        className,
      )}
    >
      <MapPin className="h-8 w-8" aria-hidden />
      {label ? (
        <span className="px-3 text-center text-xs font-medium text-muted-foreground">
          {label}
        </span>
      ) : null}
    </div>
  );
}

export default MapShell;
