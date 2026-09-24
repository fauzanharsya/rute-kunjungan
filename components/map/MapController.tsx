"use client";

import { useEffect, type RefObject } from "react";
import { useMap, useMapEvents } from "react-leaflet";
import type { Map as LeafletMap } from "leaflet";

import {
  clearAppCameraMove,
  markUserCameraOwnership,
  type CameraOwnershipStore,
} from "@/lib/map/camera-ownership";

export interface MapControllerProps {
  onMapReady?: (map: LeafletMap) => void;
  onMoveEnd?: (center: { lat: number; lng: number }) => void;
  ownershipStore?: RefObject<CameraOwnershipStore>;
  onUserCameraMove?: () => void;
}

export function MapController({
  onMapReady,
  onMoveEnd,
  ownershipStore,
  onUserCameraMove,
}: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    onMapReady?.(map);
  }, [map, onMapReady]);

  useMapEvents({
    dragstart: () => {
      const store = ownershipStore?.current;
      if (store) {
        markUserCameraOwnership(store);
        onUserCameraMove?.();
      }
    },
    zoomstart: () => {
      const store = ownershipStore?.current;
      if (store && !store.appMove) {
        markUserCameraOwnership(store);
        onUserCameraMove?.();
      }
    },
    moveend: () => {
      const store = ownershipStore?.current;
      if (store) clearAppCameraMove(store);
      const center = map.getCenter();
      onMoveEnd?.({ lat: center.lat, lng: center.lng });
    },
  });

  return null;
}

export default MapController;
