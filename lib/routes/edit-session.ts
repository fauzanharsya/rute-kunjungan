import type { EndPointMode, LocationPoint, RoutePlanDraft } from "@/types/domain";
import { isValidLocationPoint } from "@/lib/routes/location-selection";
import { getRouteDraftInputKey } from "@/lib/routes/step-navigation";

export const ROUTE_EDIT_SESSION_KEY = "rutekunjungan.route-edit.v1";

export type RouteEditStep = "start" | "customers" | "end";

export interface RouteDraftInputs {
  startPoint: LocationPoint | null;
  selectedCustomerIds: string[];
  endPoint: LocationPoint | null;
  endPointMode: EndPointMode;
}

export interface RouteEditSession {
  draftId: string;
  step: RouteEditStep;
  snapshot: RouteDraftInputs;
}

type SessionStorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const EDIT_STEPS: readonly RouteEditStep[] = ["start", "customers", "end"];

export function pickRouteDraftInputs(draft: RoutePlanDraft): RouteDraftInputs {
  return {
    startPoint: draft.startPoint,
    selectedCustomerIds: [...draft.selectedCustomerIds],
    endPoint: draft.endPoint,
    endPointMode: draft.endPointMode,
  };
}

export function createRouteEditSession(draft: RoutePlanDraft, step: RouteEditStep): RouteEditSession {
  return { draftId: draft.id, step, snapshot: pickRouteDraftInputs(draft) };
}

export function hasRouteDraftInputChanges(draft: RoutePlanDraft, session: RouteEditSession): boolean {
  return getRouteDraftInputKey(draft) !== getRouteDraftInputKey({ ...draft, ...session.snapshot });
}

function isLocationPointOrNull(value: unknown): value is LocationPoint | null {
  return value === null || isValidLocationPoint(value);
}

function parseRouteEditSession(raw: string | null): RouteEditSession | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
    const { draftId, step, snapshot } = value as Record<string, unknown>;
    if (typeof draftId !== "string" || !draftId || !EDIT_STEPS.includes(step as RouteEditStep)) return null;
    if (typeof snapshot !== "object" || snapshot === null || Array.isArray(snapshot)) return null;
    const inputs = snapshot as Record<string, unknown>;
    if (!isLocationPointOrNull(inputs.startPoint) || !isLocationPointOrNull(inputs.endPoint)) return null;
    if (!Array.isArray(inputs.selectedCustomerIds) || !inputs.selectedCustomerIds.every((id) => typeof id === "string")) return null;
    if (inputs.endPointMode !== "same_as_start" && inputs.endPointMode !== "different_location") return null;
    return {
      draftId,
      step: step as RouteEditStep,
      snapshot: {
        startPoint: inputs.startPoint,
        selectedCustomerIds: [...inputs.selectedCustomerIds],
        endPoint: inputs.endPoint,
        endPointMode: inputs.endPointMode,
      },
    };
  } catch {
    return null;
  }
}

export function readRouteEditSession(storage: SessionStorageLike): RouteEditSession | null {
  try {
    return parseRouteEditSession(storage.getItem(ROUTE_EDIT_SESSION_KEY));
  } catch {
    return null;
  }
}

export function writeRouteEditSession(storage: SessionStorageLike, session: RouteEditSession): boolean {
  try {
    storage.setItem(ROUTE_EDIT_SESSION_KEY, JSON.stringify(session));
    return true;
  } catch {
    return false;
  }
}

export function clearRouteEditSession(storage: SessionStorageLike): void {
  try {
    storage.removeItem(ROUTE_EDIT_SESSION_KEY);
  } catch {
    return;
  }
}

export function getActiveRouteEditSession(session: RouteEditSession | null, draft: RoutePlanDraft | null, step: RouteEditStep): RouteEditSession | null {
  if (!session || !draft || session.draftId !== draft.id || session.step !== step) return null;
  if (draft.currentStep !== "confirm" || (draft.maxReachedStep ?? 1) < 4) return null;
  return session;
}
