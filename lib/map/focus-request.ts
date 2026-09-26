import type { CameraRecenterTrigger } from "@/lib/map/camera-ownership";

export interface FocusSnapshot {
  latitude: number;
  longitude: number;
  zoom: number;
  focusToken: number;
  locateToken: number;
  selectionToken?: number;
  autoGpsToken?: number;
  overlayElement: HTMLElement | null;
}

export function resolveExplicitFocusTrigger(
  previous: FocusSnapshot | null,
  next: FocusSnapshot,
  initialFocusRequest: "selection" | "app" | null,
): CameraRecenterTrigger | null {
  if (!previous) {
    if (initialFocusRequest) return initialFocusRequest;
    if ((next.selectionToken ?? 0) > 0) return "selection";
    if ((next.locateToken ?? 0) > 0) return "locate";
    if ((next.autoGpsToken ?? 0) > 0) return "app";
    if (next.focusToken > 0) return "settle";
    return null;
  }
  if (previous.selectionToken !== next.selectionToken) return "selection";
  if (previous.locateToken !== next.locateToken) return "locate";
  if (previous.autoGpsToken !== next.autoGpsToken) return "app";
  if (previous.focusToken !== next.focusToken) return "settle";
  return null;
}

export function resolveFocusTrigger(
  previous: FocusSnapshot | null,
  next: FocusSnapshot,
): CameraRecenterTrigger | null {
  if (
    !previous ||
    previous.latitude !== next.latitude ||
    previous.longitude !== next.longitude ||
    !Object.is(previous.zoom, next.zoom)
  ) return "selection";
  if (previous.selectionToken !== next.selectionToken) return "selection";
  if (previous.locateToken !== next.locateToken) return "locate";
  if (previous.focusToken !== next.focusToken) return "settle";
  if (previous.overlayElement !== next.overlayElement) return "viewport";
  return null;
}

export type PinCameraState = "inactive" | "recentering" | "active";

export function matchesPendingFocus(
  pending: { trigger: CameraRecenterTrigger; token: number } | null,
  trigger: CameraRecenterTrigger,
  token: number,
): boolean {
  return pending?.trigger === trigger && pending.token === token;
}

export function transitionPinCameraState(
  event: "focus-requested" | "focus-completed" | "user-moved",
  hasPin: boolean,
  userOwned: boolean,
): PinCameraState {
  if (event === "user-moved" || !hasPin || userOwned) return "inactive";
  return event === "focus-completed" ? "active" : "recentering";
}

export function preferFocusTrigger(
  pending: CameraRecenterTrigger | null,
  incoming: CameraRecenterTrigger,
): CameraRecenterTrigger {
  const priority: Record<CameraRecenterTrigger, number> = {
    viewport: 0,
    app: 0,
    settle: 1,
    locate: 2,
    selection: 3,
  };
  return pending && priority[pending] >= priority[incoming] ? pending : incoming;
}
