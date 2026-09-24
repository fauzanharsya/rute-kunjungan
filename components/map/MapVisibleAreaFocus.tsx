"use client";

import * as React from "react";
import L from "leaflet";
import { useMap } from "react-leaflet";

import {
  getFocusPanOffset,
  getVisibleAreaCenter,
} from "@/lib/map/visible-area";
import {
  markAppCameraMove,
  shouldRecenter,
  type CameraOwnershipStore,
  type CameraRecenterTrigger,
} from "@/lib/map/camera-ownership";
import {
  preferFocusTrigger,
  resolveExplicitFocusTrigger,
  resolveFocusTrigger,
  type FocusSnapshot,
} from "@/lib/map/focus-request";

export { getVisibleAreaCenter };
export type { VisibleAreaRectangle } from "@/lib/map/visible-area";

export interface MapVisibleAreaFocusProps {
  latitude: number;
  longitude: number;
  zoom?: number;
  overlayElement: HTMLElement | null;
  cameraAdjustments?: ResponsiveCameraAdjustments;
  focusToken?: number;
  locateToken?: number;
  locatePosition?: { latitude: number; longitude: number } | null;
  autoGpsPosition?: { latitude: number; longitude: number } | null;
  autoGpsToken?: number;
  selectionToken?: number;
  focusPolicy?: "automatic" | "explicit";
  initialFocusRequest?: "selection" | "app" | null;
  onFocusComplete?: (trigger: "selection" | "locate" | "app" | "settle", token: number) => void;
  hasFocusTarget?: boolean;
  ownershipStore?: React.RefObject<CameraOwnershipStore>;
}

export interface CameraAdjustment {
  x: number;
  y: number;
}

export interface ResponsiveCameraAdjustments {
  mobile: CameraAdjustment;
  desktop: CameraAdjustment;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const FOCUS_ANIMATION_DURATION = 0.25;
const NEAR_ZERO_OFFSET_PX = 1;
const MAX_FOCUS_RETRIES = 60;

export function MapVisibleAreaFocus({
  latitude,
  longitude,
  zoom,
  overlayElement,
  cameraAdjustments,
  focusToken = 0,
  locateToken = 0,
  locatePosition = null,
  autoGpsPosition = null,
  autoGpsToken = 0,
  selectionToken = 0,
  focusPolicy = "automatic",
  initialFocusRequest = null,
  onFocusComplete,
  hasFocusTarget = true,
  ownershipStore,
}: MapVisibleAreaFocusProps) {
  const map = useMap();

  const stateRef = React.useRef<FocusSnapshot | null>(null);
  const moveRunRef = React.useRef(0);
  const moveCleanupRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => () => moveCleanupRef.current?.(), [map]);

  React.useEffect(() => {
    const mapElement = map.getContainer();
    let animationFrame = 0;
    let focusRetries = 0;
    let pendingTrigger: CameraRecenterTrigger | null = null;
    const snapshot: FocusSnapshot = {
      latitude,
      longitude,
      zoom: zoom ?? Number.NaN,
      focusToken,
      locateToken,
      selectionToken,
      autoGpsToken,
      overlayElement,
    };

    const isOverlaySettling = () =>
      overlayElement?.dataset.sheetSettling === "true";

    const focusMarker = (trigger: CameraRecenterTrigger): boolean => {
      const store = ownershipStore?.current;
      if ((focusPolicy === "explicit" || onFocusComplete) && store?.userOwned) return true;
      if (store && !shouldRecenter(trigger, store)) return true;
      if (focusPolicy === "explicit" && trigger === "settle" && !hasFocusTarget) return true;
      if (focusPolicy === "explicit" && !overlayElement) return false;
      if (onFocusComplete && !overlayElement) return false;

      map.invalidateSize({ animate: false, pan: false });

      const mapRect = mapElement.getBoundingClientRect();
      if (mapRect.width <= 0 || mapRect.height <= 0) return false;
      const overlayRect = overlayElement?.getBoundingClientRect() ?? null;
      const visibleCenter = getVisibleAreaCenter(mapRect, overlayRect);
      const adjustment = cameraAdjustments
        ? window.matchMedia("(min-width: 768px)").matches
          ? cameraAdjustments.desktop
          : cameraAdjustments.mobile
        : { x: 0, y: 0 };
      const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;

      const target = trigger === "app" ? autoGpsPosition : trigger === "locate" ? locatePosition : null;
      const targetLat = target?.latitude ?? latitude;
      const targetLng = target?.longitude ?? longitude;
      const currentZoom = map.getZoom();
      const targetZoom = trigger === "locate" || trigger === "app" || (focusPolicy === "explicit" && trigger === "settle")
        ? currentZoom
        : zoom ?? currentZoom;
      const token = trigger === "selection"
        ? selectionToken
        : trigger === "locate"
          ? locateToken
          : trigger === "settle"
            ? focusToken
            : autoGpsToken;

      const finish = () => {
        moveCleanupRef.current?.();
        if (!store?.userOwned && trigger !== "viewport") {
          onFocusComplete?.(trigger, token);
        }
      };

      const begin = () => {
        moveCleanupRef.current?.();
        const run = ++moveRunRef.current;
        const onEnd = () => {
          if (run === moveRunRef.current) finish();
        };
        map.on("moveend", onEnd);
        moveCleanupRef.current = () => {
          map.off("moveend", onEnd);
          moveCleanupRef.current = null;
        };
        if (store) markAppCameraMove(store);
      };

      if (targetZoom !== currentZoom) {
        const centerPoint = map
          .project([targetLat, targetLng], targetZoom)
          .subtract(
            L.point(
              visibleCenter.x + adjustment.x - mapRect.width / 2,
              visibleCenter.y + adjustment.y - mapRect.height / 2,
            ),
          );
        const targetCenter = map.unproject(centerPoint, targetZoom);
        begin();
        map.setView(targetCenter, targetZoom, {
          animate: !reducedMotion,
          duration: FOCUS_ANIMATION_DURATION,
        });
        return true;
      }

      const markerPoint = map.latLngToContainerPoint([targetLat, targetLng]);
      const offset = getFocusPanOffset(markerPoint, visibleCenter, adjustment);
      if (
        Math.abs(offset.x) < NEAR_ZERO_OFFSET_PX &&
        Math.abs(offset.y) < NEAR_ZERO_OFFSET_PX
      ) {
        if (!store?.userOwned && trigger !== "viewport") onFocusComplete?.(trigger, token);
        return true;
      }
      begin();
      map.panBy([offset.x, offset.y], {
        animate: !reducedMotion,
        duration: FOCUS_ANIMATION_DURATION,
      });
      return true;
    };

    const scheduleFocus = (trigger: CameraRecenterTrigger) => {
      pendingTrigger = preferFocusTrigger(pendingTrigger, trigger);
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => {
        animationFrame = 0;
        const currentTrigger = pendingTrigger;
        pendingTrigger = null;
        if (!currentTrigger) return;
        if (isOverlaySettling() || !focusMarker(currentTrigger)) {
          if (focusRetries >= MAX_FOCUS_RETRIES) return;
          focusRetries += 1;
          animationFrame = requestAnimationFrame(() => scheduleFocus(currentTrigger));
          return;
        }
        focusRetries = 0;
        stateRef.current = snapshot;
      });
    };

    const initialTrigger = focusPolicy === "explicit"
      ? resolveExplicitFocusTrigger(stateRef.current, snapshot, initialFocusRequest)
      : resolveFocusTrigger(stateRef.current, snapshot);
    if (initialTrigger) {
      scheduleFocus(initialTrigger);
    }

    let observerInitialized = false;
    const resizeObserver = new ResizeObserver((entries) => {
      if (focusPolicy === "explicit") return;
      if (!observerInitialized) {
        observerInitialized = true;
        return;
      }
      const allSettlingOverlay = entries.every(
        (entry) => entry.target === overlayElement && isOverlaySettling(),
      );
      if (allSettlingOverlay) return;
      scheduleFocus("viewport");
    });
    resizeObserver.observe(mapElement);
    if (overlayElement) {
      resizeObserver.observe(overlayElement);
    }

    const handleWindowResize = () => {
      if (focusPolicy !== "explicit") scheduleFocus("viewport");
    };
    window.addEventListener("resize", handleWindowResize);

    return () => {
      cancelAnimationFrame(animationFrame);
      pendingTrigger = null;
      resizeObserver.disconnect();
      window.removeEventListener("resize", handleWindowResize);
    };
  }, [
    cameraAdjustments,
    autoGpsPosition,
    autoGpsToken,
    focusPolicy,
    focusToken,
    hasFocusTarget,
    initialFocusRequest,
    latitude,
    locatePosition,
    locateToken,
    longitude,
    map,
    overlayElement,
    ownershipStore,
    onFocusComplete,
    selectionToken,
    zoom,
  ]);

  return null;
}
