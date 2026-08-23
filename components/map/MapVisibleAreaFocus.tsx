"use client";

import * as React from "react";
import { useMap } from "react-leaflet";

export interface MapVisibleAreaFocusProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  overlayRef: React.RefObject<HTMLElement | null>;
  cameraAdjustments?: ResponsiveCameraAdjustments;
}

export interface CameraAdjustment {
  x: number;
  y: number;
}

export interface ResponsiveCameraAdjustments {
  mobile: CameraAdjustment;
  desktop: CameraAdjustment;
}

interface Rectangle {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export function getVisibleAreaCenter(
  mapRect: Rectangle,
  overlayRect: Rectangle | null,
): { x: number; y: number } {
  const mapCenter = {
    x: mapRect.width / 2,
    y: mapRect.height / 2,
  };

  if (!overlayRect || mapRect.width <= 0 || mapRect.height <= 0) {
    return mapCenter;
  }

  const left = Math.max(mapRect.left, overlayRect.left);
  const top = Math.max(mapRect.top, overlayRect.top);
  const right = Math.min(mapRect.right, overlayRect.right);
  const bottom = Math.min(mapRect.bottom, overlayRect.bottom);
  const overlapWidth = Math.max(0, right - left);
  const overlapHeight = Math.max(0, bottom - top);
  const overlapArea = overlapWidth * overlapHeight;
  const mapArea = mapRect.width * mapRect.height;
  const visibleArea = mapArea - overlapArea;

  if (overlapArea === 0 || visibleArea <= 0) {
    return mapCenter;
  }

  const overlapCenterX = left - mapRect.left + overlapWidth / 2;
  const overlapCenterY = top - mapRect.top + overlapHeight / 2;

  return {
    x: (mapArea * mapCenter.x - overlapArea * overlapCenterX) / visibleArea,
    y: (mapArea * mapCenter.y - overlapArea * overlapCenterY) / visibleArea,
  };
}

export function MapVisibleAreaFocus({
  latitude,
  longitude,
  zoom,
  overlayRef,
  cameraAdjustments,
}: MapVisibleAreaFocusProps) {
  const map = useMap();

  React.useEffect(() => {
    const mapElement = map.getContainer();
    let animationFrame = 0;

    const focusMarker = () => {
      map.invalidateSize({ animate: false, pan: false });

      const mapRect = mapElement.getBoundingClientRect();
      const overlayRect = overlayRef.current?.getBoundingClientRect() ?? null;
      const visibleCenter = getVisibleAreaCenter(mapRect, overlayRect);
      const adjustment = cameraAdjustments
        ? window.matchMedia("(min-width: 768px)").matches
          ? cameraAdjustments.desktop
          : cameraAdjustments.mobile
        : { x: 0, y: 0 };
      const offsetX = mapRect.width / 2 - visibleCenter.x - adjustment.x;
      const offsetY = mapRect.height / 2 - visibleCenter.y - adjustment.y;

      map.setView([latitude, longitude], zoom ?? map.getZoom(), {
        animate: false,
      });
      map.panBy([offsetX, offsetY], { animate: false });
    };

    const scheduleFocus = () => {
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(focusMarker);
    };

    const resizeObserver = new ResizeObserver(scheduleFocus);
    resizeObserver.observe(mapElement);
    if (overlayRef.current) {
      resizeObserver.observe(overlayRef.current);
    }

    window.addEventListener("resize", scheduleFocus);
    scheduleFocus();

    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", scheduleFocus);
    };
  }, [cameraAdjustments, latitude, longitude, map, overlayRef, zoom]);

  return null;
}
