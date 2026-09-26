import type { LocationPoint } from "@/types/domain";
import type { Coordinates } from "@/lib/routes/location-selection";

export type StartCameraPhase =
  | "idle"
  | "gps-centered"
  | "selection-centered"
  | "user-moved"
  | "recentering";

export type StartCameraEvent =
  | { type: "gps-focus-requested" }
  | { type: "gps-failed" }
  | { type: "focus-canceled" }
  | { type: "device-position-changed" }
  | { type: "recenter-failed"; fallback: StartCameraPhase }
  | { type: "selection-confirmed" }
  | { type: "recenter-requested" }
  | { type: "focus-completed"; target: "gps" | "pin" }
  | { type: "user-moved" };

export function transitionStartCamera(
  state: StartCameraPhase,
  event: StartCameraEvent,
): StartCameraPhase {
  if (event.type === "gps-failed") return state;
  if (event.type === "focus-canceled") return "idle";
  if (event.type === "device-position-changed") {
    return state === "gps-centered" ? "idle" : state;
  }
  if (event.type === "recenter-failed") return event.fallback;
  if (event.type === "user-moved") return "user-moved";
  if (event.type === "focus-completed") {
    return event.target === "gps" ? "gps-centered" : "selection-centered";
  }
  if (event.type === "gps-focus-requested") {
    return state === "idle" ? "recentering" : state;
  }
  return "recentering";
}

export function getSettledFocusEvent(input: {
  trigger: "settle" | "viewport";
  phase: StartCameraPhase;
  userOwned: boolean;
  hasSelection: boolean;
  hasGpsPreview: boolean;
}): StartCameraEvent | null {
  if (
    input.trigger !== "settle" ||
    input.userOwned ||
    input.phase === "user-moved"
  ) return null;
  if (input.hasSelection) return { type: "focus-completed", target: "pin" };
  if (input.hasGpsPreview) return { type: "focus-completed", target: "gps" };
  return null;
}

export function canApplyAutomaticGps(input: {
  requestEpoch: number;
  currentEpoch: number;
  hasSelection: boolean;
  userOwned: boolean;
  pickerOpen: boolean;
}): boolean {
  return (
    input.requestEpoch === input.currentEpoch &&
    !input.hasSelection &&
    !input.userOwned &&
    !input.pickerOpen
  );
}

export function shouldBeginAutomaticGps(requested: boolean, supported: boolean): boolean {
  return !requested && supported;
}

export function shouldFocusConfirmedGps(
  requestEpoch: number,
  currentEpoch: number,
  userOwned: boolean,
): boolean {
  return requestEpoch === currentEpoch && !userOwned;
}

export function shouldShowSelectedPin(
  point: LocationPoint | null,
): point is LocationPoint {
  return point !== null;
}

export function resolveVisibleRoutePin(
  selectedPoint: LocationPoint | null,
  gpsPreview: Coordinates | null,
): Coordinates | null {
  return selectedPoint ?? gpsPreview;
}

export function canRecenterSelectedPin(point: LocationPoint | null): boolean {
  return point !== null;
}

export function resolveMainRecenterTarget(
  selectedPoint: LocationPoint | null,
  gpsPosition: Coordinates | null,
): "pin" | "gps" | "request-gps" {
  if (selectedPoint) return "pin";
  if (gpsPosition) return "gps";
  return "request-gps";
}
