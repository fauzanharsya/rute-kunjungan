"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { Marker, useMap } from "react-leaflet";

export interface LocationMarkerProps {
  latitude: number;
  longitude: number;
  viewportOffsetY?: number;
  viewportZoom?: number;
}

export function LocationMarker({
  latitude,
  longitude,
  viewportOffsetY = 0,
  viewportZoom,
}: LocationMarkerProps) {
  const map = useMap();
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: '<div aria-hidden="true" style="display:flex;align-items:center;justify-content:center;width:64px;height:64px;border-radius:9999px;background:rgba(0,106,53,0.14);"><img src="/icons/customer-location-pin.svg" alt="" width="24" height="30" style="display:block;width:24px;height:30px;" /></div>',
        iconSize: [64, 64],
        iconAnchor: [32, 32],
      }),
    [],
  );

  useEffect(() => {
    if (viewportOffsetY === 0 && viewportZoom === undefined) return;

    map.setView([latitude, longitude], viewportZoom ?? map.getZoom(), {
      animate: false,
    });
    if (viewportOffsetY !== 0) {
      map.panBy([0, viewportOffsetY], { animate: false });
    }
  }, [latitude, longitude, map, viewportOffsetY, viewportZoom]);

  return (
    <Marker
      position={[latitude, longitude]}
      icon={icon}
      interactive={false}
      keyboard={false}
      bubblingMouseEvents={false}
    />
  );
}

export default LocationMarker;
