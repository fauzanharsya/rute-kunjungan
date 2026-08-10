"use client";

import dynamic from "next/dynamic";

const LocationMarker = dynamic(
  () =>
    import("@/components/map/LocationMarker").then((m) => m.LocationMarker),
  { ssr: false },
);

export interface FormLocationMarkerProps {
  latitude: number;
  longitude: number;
}

export function FormLocationMarker({
  latitude,
  longitude,
}: FormLocationMarkerProps) {
  return (
    <LocationMarker
      latitude={latitude}
      longitude={longitude}
      viewportOffsetY={35}
    />
  );
}
