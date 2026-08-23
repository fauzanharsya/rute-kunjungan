import type {
  EndPointMode,
  LocationPoint,
  RoutePlanDraft,
  RoutePlanDraftStep,
} from "@/types/domain";
import { validateLocationPoint } from "@/lib/validation/domain";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export function isValidLocationPoint(value: unknown): value is LocationPoint {
  return validateLocationPoint(value, "locationPoint") === undefined;
}

export function resolveStartPointMapLocation(
  startPoint: unknown,
  previewPosition: Coordinates | null,
): Coordinates | null {
  return isValidLocationPoint(startPoint) ? startPoint : previewPosition;
}

export function isStartPointContinueEnabled(
  startPoint: unknown,
  navigationPending: boolean,
): boolean {
  return !navigationPending && isValidLocationPoint(startPoint);
}

export function selectStartPoint(
  draft: RoutePlanDraft,
  point: unknown,
  updatedAt: string,
): RoutePlanDraft {
  if (!isValidLocationPoint(point)) return draft;

  return {
    ...draft,
    startPoint: point,
    updatedAt,
  };
}

export function setDraftCurrentStep(
  draft: RoutePlanDraft,
  currentStep: RoutePlanDraftStep,
  updatedAt: string,
): RoutePlanDraft {
  return {
    ...draft,
    currentStep,
    updatedAt,
  };
}

export function resolveEffectiveEndPoint(
  startPoint: unknown,
  endPoint: unknown,
  endPointMode: EndPointMode,
): LocationPoint | null {
  if (endPointMode === "same_as_start") {
    return isValidLocationPoint(startPoint) ? startPoint : null;
  }

  return isValidLocationPoint(endPoint) ? endPoint : null;
}
