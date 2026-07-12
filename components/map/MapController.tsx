"use client";

import { useEffect } from "react";
import { useMap, useMapEvents } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";

export interface MapControllerProps {
  onMapReady?: (map: LeafletMap) => void;
  onMoveEnd?: (center: { lat: number; lng: number }) => void;
}

export function MapController({ onMapReady, onMoveEnd }: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    onMapReady?.(map);
  }, [map, onMapReady]);

  useMapEvents({
    moveend: () => {
      const center = map.getCenter();
      onMoveEnd?.({ lat: center.lat, lng: center.lng });
    },
  });

  return null;
}

export default MapController;
