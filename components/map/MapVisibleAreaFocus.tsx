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
  createFocusLifecycle,
  type FocusCancellationReason,
  type FocusIdentity,
  type FocusTerminal,
} from "@/lib/map/focus-lifecycle";
import {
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
  onFocusStart?: (trigger: CameraRecenterTrigger, token: number) => void;
  onFocusComplete?: (trigger: CameraRecenterTrigger, token: number) => void;
  onFocusCancel?: (trigger: CameraRecenterTrigger, token: number, reason: FocusCancellationReason) => void;
  hasFocusTarget?: boolean;
  hasSelectedLocation?: boolean;
  userTakeoverToken?: number;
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
const TARGET_TOLERANCE_PX = 3;
const MAX_FOCUS_RETRIES = 60;
const MOVE_TIMEOUT_MS = 1500;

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
  onFocusStart,
  onFocusComplete,
  onFocusCancel,
  hasFocusTarget = true,
  hasSelectedLocation = false,
  userTakeoverToken = 0,
  ownershipStore,
}: MapVisibleAreaFocusProps) {
  const map = useMap();
  const stateRef = React.useRef<FocusSnapshot | null>(null);
  const deferredRef = React.useRef<"settle" | "viewport" | null>(null);
  const unmountTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const takeoverRef = React.useRef(userTakeoverToken);
  const [layoutRevision, setLayoutRevision] = React.useState(0);
  const [lifecycle] = React.useState(() => createFocusLifecycle());

  React.useLayoutEffect(() => {
    lifecycle.setTerminalHandler((event: FocusTerminal) => {
      const { request } = event;
      if (event.outcome === "completed") {
        onFocusComplete?.(request.trigger, request.token);
        const layout = lifecycle.takeDeferredLayout();
        if (layout && !ownershipStore?.current.userOwned) {
          deferredRef.current = layout;
          setLayoutRevision((revision) => revision + 1);
        }
      } else {
        onFocusCancel?.(request.trigger, request.token, event.reason);
        if (event.reason === "timeout" || event.reason === "interrupted") {
          lifecycle.takeDeferredLayout();
        }
      }
    });
  }, [lifecycle, onFocusComplete, onFocusCancel, ownershipStore]);

  React.useEffect(() => {
    if (unmountTimerRef.current) clearTimeout(unmountTimerRef.current);
    unmountTimerRef.current = null;
    return () => {
      unmountTimerRef.current = setTimeout(() => lifecycle.cancel("unmount"), 0);
    };
  }, [lifecycle]);

  React.useEffect(() => {
    if (takeoverRef.current === userTakeoverToken) return;
    takeoverRef.current = userTakeoverToken;
    lifecycle.cancel("user");
    deferredRef.current = null;
  }, [lifecycle, userTakeoverToken]);

  React.useEffect(() => {
    const mapElement = map.getContainer();
    let animationFrame = 0;
    let observerInitialized = false;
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

    const tokenFor = (trigger: CameraRecenterTrigger) =>
      trigger === "selection" ? selectionToken :
      trigger === "locate" ? locateToken :
      trigger === "app" ? autoGpsToken : focusToken;

    const requestFor = (trigger: CameraRecenterTrigger): FocusIdentity => {
      const target = trigger === "app" ? autoGpsPosition :
        trigger === "locate" ? locatePosition : null;
      const currentZoom = map.getZoom();
      return {
        trigger,
        token: tokenFor(trigger),
        latitude: target?.latitude ?? latitude,
        longitude: target?.longitude ?? longitude,
        zoom: trigger === "app" || trigger === "locate" ||
          (focusPolicy === "explicit" && trigger === "settle")
          ? currentZoom
          : zoom ?? currentZoom,
      };
    };

    const attempt = (generation: number, request: FocusIdentity) => {
      if (!lifecycle.current(generation) || lifecycle.getActive()?.started) return;
      if (ownershipStore?.current.userOwned) {
        lifecycle.cancel("user", generation);
        return;
      }
      const mapRect = mapElement.getBoundingClientRect();
      if (
        (overlayElement?.dataset.sheetSettling === "true") ||
        ((focusPolicy === "explicit" || onFocusComplete) && !overlayElement) ||
        mapRect.width <= 0 || mapRect.height <= 0
      ) {
        if (lifecycle.retry(generation, MAX_FOCUS_RETRIES)) {
          animationFrame = requestAnimationFrame(() => attempt(generation, request));
        }
        return;
      }

      map.invalidateSize({ animate: false, pan: false });
      const adjustment = cameraAdjustments
        ? window.matchMedia("(min-width: 768px)").matches
          ? cameraAdjustments.desktop
          : cameraAdjustments.mobile
        : { x: 0, y: 0 };
      const visibleCenter = getVisibleAreaCenter(
        mapRect,
        overlayElement?.getBoundingClientRect() ?? null,
      );
      const markerPoint = map.latLngToContainerPoint([request.latitude, request.longitude]);
      const offset = getFocusPanOffset(markerPoint, visibleCenter, adjustment);
      const zoomChanges = request.zoom !== map.getZoom();
      const reached = () => {
        if (Math.abs(map.getZoom() - request.zoom) > 0.001) return false;
        const currentRect = mapElement.getBoundingClientRect();
        if (currentRect.width <= 0 || currentRect.height <= 0) return false;
        const center = getVisibleAreaCenter(
          currentRect,
          overlayElement?.getBoundingClientRect() ?? null,
        );
        const point = map.latLngToContainerPoint([request.latitude, request.longitude]);
        return Math.abs(point.x - center.x - adjustment.x) <= TARGET_TOLERANCE_PX &&
          Math.abs(point.y - center.y - adjustment.y) <= TARGET_TOLERANCE_PX;
      };

      onFocusStart?.(request.trigger, request.token);
      if (!zoomChanges &&
        Math.abs(offset.x) < NEAR_ZERO_OFFSET_PX &&
        Math.abs(offset.y) < NEAR_ZERO_OFFSET_PX
      ) {
        lifecycle.complete(generation, reached());
        return;
      }

      const reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY).matches;
      const centerPoint = zoomChanges
        ? map.project([request.latitude, request.longitude], request.zoom).subtract(
            L.point(
              visibleCenter.x + adjustment.x - mapRect.width / 2,
              visibleCenter.y + adjustment.y - mapRect.height / 2,
            ),
          )
        : null;

      lifecycle.start(generation, {
        stop: () => map.stop(),
        subscribe: (onEnd) => {
          const handleEnd = () => {
            if (ownershipStore?.current.userOwned) lifecycle.cancel("user", generation);
            else onEnd();
          };
          map.on("moveend", handleEnd);
          return () => map.off("moveend", handleEnd);
        },
        start: () => {
          if (ownershipStore) markAppCameraMove(ownershipStore.current);
          if (centerPoint) {
            map.setView(map.unproject(centerPoint, request.zoom), request.zoom, {
              animate: !reducedMotion,
              duration: FOCUS_ANIMATION_DURATION,
            });
          } else {
            map.panBy([offset.x, offset.y], {
              animate: !reducedMotion,
              duration: FOCUS_ANIMATION_DURATION,
            });
          }
        },
        reached,
        animated: !reducedMotion,
        timeoutMs: MOVE_TIMEOUT_MS,
        scheduleTimeout: (callback, ms) => {
          const timer = window.setTimeout(callback, ms);
          return () => window.clearTimeout(timer);
        },
      });
    };

    const schedule = (trigger: CameraRecenterTrigger) => {
      if (ownershipStore?.current.userOwned || !shouldRecenter(trigger, ownershipStore?.current ?? { userOwned: false })) {
        if (ownershipStore?.current.userOwned) lifecycle.cancel("user");
        stateRef.current = snapshot;
        return;
      }
      if (focusPolicy === "explicit" && trigger === "settle" && !hasFocusTarget) {
        stateRef.current = snapshot;
        return;
      }
      if (trigger === "app" && (hasSelectedLocation || !autoGpsPosition)) {
        onFocusCancel?.(
          "app",
          autoGpsToken,
          hasSelectedLocation ? "superseded" : "interrupted",
        );
        stateRef.current = snapshot;
        return;
      }
      const request = requestFor(trigger);
      const generation = lifecycle.accept(request, () => map.stop());
      stateRef.current = snapshot;
      if (generation === null) {
        const active = lifecycle.getActive();
        if (active && !active.started) {
          cancelAnimationFrame(animationFrame);
          animationFrame = requestAnimationFrame(() => attempt(active.generation, active.request));
        }
        return;
      }
      if (lifecycle.getActive()?.started) return;
      cancelAnimationFrame(animationFrame);
      animationFrame = requestAnimationFrame(() => attempt(generation, request));
    };

    const previous = stateRef.current;
    const trigger = focusPolicy === "explicit"
      ? resolveExplicitFocusTrigger(previous, snapshot, initialFocusRequest)
      : resolveFocusTrigger(previous, snapshot);
    if (previous && previous.focusToken !== snapshot.focusToken && trigger &&
      trigger !== "settle" && trigger !== "viewport") {
      lifecycle.deferLayout("settle");
    }
    if (deferredRef.current && trigger &&
      trigger !== "settle" && trigger !== "viewport") {
      lifecycle.deferLayout(deferredRef.current);
      deferredRef.current = null;
      schedule(trigger);
    } else if (deferredRef.current && !lifecycle.getActive()) {
      const deferred = deferredRef.current;
      deferredRef.current = null;
      schedule(trigger === "settle" ? "settle" : deferred);
    } else if (trigger) {
      schedule(trigger);
    } else {
      const active = lifecycle.getActive();
      if (active && !active.started) {
        animationFrame = requestAnimationFrame(() => attempt(active.generation, active.request));
      }
    }

    const resizeObserver = new ResizeObserver((entries) => {
      if (focusPolicy === "explicit") return;
      if (!observerInitialized) {
        observerInitialized = true;
        return;
      }
      if (entries.every((entry) =>
        entry.target === overlayElement && overlayElement?.dataset.sheetSettling === "true"
      )) return;
      schedule("viewport");
    });
    resizeObserver.observe(mapElement);
    if (overlayElement) resizeObserver.observe(overlayElement);
    const onResize = () => {
      if (focusPolicy !== "explicit") schedule("viewport");
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [
    map,
    lifecycle,
    latitude,
    longitude,
    zoom,
    overlayElement,
    cameraAdjustments,
    focusToken,
    locateToken,
    locatePosition,
    autoGpsPosition,
    autoGpsToken,
    selectionToken,
    focusPolicy,
    initialFocusRequest,
    hasFocusTarget,
    hasSelectedLocation,
    onFocusComplete,
    onFocusStart,
    onFocusCancel,
    ownershipStore,
    layoutRevision,
  ]);

  return null;
}
