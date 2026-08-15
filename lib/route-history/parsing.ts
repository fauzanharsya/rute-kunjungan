import type { ApiErrorDetail } from "@/lib/api/response";
import type {
  GoogleMapsHandoffSegment,
  LocationPoint,
  OptimizedRouteResult,
  RouteGeometry,
  RoutePlanSummary,
  RouteStopSnapshot,
} from "@/types/domain";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return Number.isInteger(value) && isFiniteNonNegative(value);
}

function isDateString(value: unknown): value is string {
  return isNonEmptyString(value) && !Number.isNaN(Date.parse(value));
}

function isLatitude(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -90 && value <= 90;
}

function isLongitude(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= -180 && value <= 180;
}

function parseLocationPoint(value: unknown): LocationPoint | null {
  if (!isRecord(value)) return null;
  const sources = ["gps", "map", "search", "saved_address", "customer", "manual"];
  if (
    !isNonEmptyString(value.label) ||
    !isNonEmptyString(value.address) ||
    !isLatitude(value.latitude) ||
    !isLongitude(value.longitude) ||
    typeof value.source !== "string" ||
    !sources.includes(value.source)
  ) {
    return null;
  }
  return {
    label: value.label,
    address: value.address,
    latitude: value.latitude,
    longitude: value.longitude,
    source: value.source as LocationPoint["source"],
  };
}

function parseRouteStop(value: unknown): RouteStopSnapshot | null {
  if (!isRecord(value)) return null;
  if (
    !isNonEmptyString(value.id) ||
    !isNonNegativeInteger(value.orderIndex) ||
    (value.stopType !== "start" && value.stopType !== "customer" && value.stopType !== "end") ||
    !isNonEmptyString(value.nameSnapshot) ||
    !isNonEmptyString(value.addressSnapshot) ||
    !isLatitude(value.latitude) ||
    !isLongitude(value.longitude) ||
    (value.routePlanId !== undefined && !isNonEmptyString(value.routePlanId)) ||
    (value.customerId !== undefined && value.customerId !== null && !isNonEmptyString(value.customerId)) ||
    (value.segmentDistanceMeters !== undefined && value.segmentDistanceMeters !== null && !isFiniteNonNegative(value.segmentDistanceMeters)) ||
    (value.segmentDurationSeconds !== undefined && value.segmentDurationSeconds !== null && !isFiniteNonNegative(value.segmentDurationSeconds))
  ) {
    return null;
  }
  return {
    id: value.id,
    ...(value.routePlanId !== undefined ? { routePlanId: value.routePlanId as string } : {}),
    orderIndex: value.orderIndex,
    stopType: value.stopType,
    ...(value.customerId !== undefined ? { customerId: value.customerId as string | null } : {}),
    nameSnapshot: value.nameSnapshot,
    addressSnapshot: value.addressSnapshot,
    latitude: value.latitude,
    longitude: value.longitude,
    ...(value.segmentDistanceMeters !== undefined
      ? { segmentDistanceMeters: value.segmentDistanceMeters as number | null }
      : {}),
    ...(value.segmentDurationSeconds !== undefined
      ? { segmentDurationSeconds: value.segmentDurationSeconds as number | null }
      : {}),
  };
}

function parseRouteGeometry(value: unknown): RouteGeometry | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (!isRecord(value) || value.type !== "LineString" || !Array.isArray(value.coordinates)) return undefined;
  const coordinates: [number, number][] = [];
  for (const coordinate of value.coordinates) {
    if (!Array.isArray(coordinate) || coordinate.length !== 2 || !isLongitude(coordinate[0]) || !isLatitude(coordinate[1])) {
      return undefined;
    }
    coordinates.push([coordinate[0], coordinate[1]]);
  }
  return { type: "LineString", coordinates };
}

function parseGoogleMapsSegment(value: unknown): GoogleMapsHandoffSegment | null {
  if (!isRecord(value) || !isNonNegativeInteger(value.index) || !isNonEmptyString(value.label) || !isNonEmptyString(value.url) || !Array.isArray(value.waypoints)) {
    return null;
  }
  const origin = parseLocationPoint(value.origin);
  const destination = parseLocationPoint(value.destination);
  const waypoints = value.waypoints.map(parseLocationPoint);
  if (!origin || !destination || waypoints.some((point) => point === null)) return null;
  return {
    index: value.index,
    label: value.label,
    origin,
    destination,
    waypoints: waypoints as LocationPoint[],
    url: value.url,
  };
}

export function parseRoutePlanSummary(value: unknown): RoutePlanSummary | null {
  if (!isRecord(value)) return null;
  if (
    !isNonEmptyString(value.routePlanId) ||
    !isDateString(value.createdAt) ||
    !isNonEmptyString(value.startLabel) ||
    !isNonEmptyString(value.startAddress) ||
    !isNonEmptyString(value.endLabel) ||
    !isNonEmptyString(value.endAddress) ||
    !isFiniteNonNegative(value.totalDistanceMeters) ||
    !isFiniteNonNegative(value.totalDurationSeconds) ||
    !isFiniteNonNegative(value.estimatedFuelLiters) ||
    !isFiniteNonNegative(value.estimatedFuelCost)
  ) {
    return null;
  }
  return {
    routePlanId: value.routePlanId,
    createdAt: value.createdAt,
    startLabel: value.startLabel,
    startAddress: value.startAddress,
    endLabel: value.endLabel,
    endAddress: value.endAddress,
    totalDistanceMeters: value.totalDistanceMeters,
    totalDurationSeconds: value.totalDurationSeconds,
    estimatedFuelLiters: value.estimatedFuelLiters,
    estimatedFuelCost: value.estimatedFuelCost,
  };
}

export function parseRoutePlanSummaryList(value: unknown): RoutePlanSummary[] | null {
  if (!Array.isArray(value)) return null;
  const summaries = value.map(parseRoutePlanSummary);
  return summaries.some((summary) => summary === null) ? null : (summaries as RoutePlanSummary[]);
}

export function parseOptimizedRouteResult(value: unknown): OptimizedRouteResult | null {
  if (!isRecord(value) || !isNonEmptyString(value.routePlanId) || !Array.isArray(value.orderedStops) || !isRecord(value.estimate) || !Array.isArray(value.googleMapsSegments) || !isDateString(value.createdAt)) {
    return null;
  }
  const orderedStops = value.orderedStops.map(parseRouteStop);
  const googleMapsSegments = value.googleMapsSegments.map(parseGoogleMapsSegment);
  const routeGeometry = parseRouteGeometry(value.routeGeometry);
  if (
    orderedStops.length === 0 ||
    orderedStops.some((stop) => stop === null) ||
    orderedStops.some((stop) => stop?.routePlanId !== undefined && stop.routePlanId !== value.routePlanId) ||
    new Set(orderedStops.map((stop) => stop?.orderIndex)).size !== orderedStops.length ||
    googleMapsSegments.some((segment) => segment === null) ||
    (value.routeGeometry !== undefined && routeGeometry === undefined) ||
    !isFiniteNonNegative(value.estimate.totalDistanceMeters) ||
    !isFiniteNonNegative(value.estimate.totalDurationSeconds) ||
    !isFiniteNonNegative(value.estimate.estimatedFuelLiters) ||
    !isFiniteNonNegative(value.estimate.estimatedFuelCost)
  ) {
    return null;
  }
  return {
    routePlanId: value.routePlanId,
    orderedStops: orderedStops as RouteStopSnapshot[],
    estimate: {
      totalDistanceMeters: value.estimate.totalDistanceMeters,
      totalDurationSeconds: value.estimate.totalDurationSeconds,
      estimatedFuelLiters: value.estimate.estimatedFuelLiters,
      estimatedFuelCost: value.estimate.estimatedFuelCost,
    },
    ...(value.routeGeometry !== undefined ? { routeGeometry } : {}),
    googleMapsSegments: googleMapsSegments as GoogleMapsHandoffSegment[],
    createdAt: value.createdAt,
  };
}

export function routeResultToSummary(result: OptimizedRouteResult): RoutePlanSummary | null {
  const start = result.orderedStops.find((stop) => stop.stopType === "start");
  const end = result.orderedStops.find((stop) => stop.stopType === "end");
  if (!start || !end) return null;
  return {
    routePlanId: result.routePlanId,
    createdAt: result.createdAt,
    startLabel: start.nameSnapshot,
    startAddress: start.addressSnapshot,
    endLabel: end.nameSnapshot,
    endAddress: end.addressSnapshot,
    ...result.estimate,
  };
}

export function parseErrorDetails(value: unknown): Record<string, unknown> | ApiErrorDetail[] | undefined {
  if (Array.isArray(value)) {
    return value.every((detail) => isRecord(detail) && typeof detail.message === "string" && (detail.field === undefined || typeof detail.field === "string"))
      ? (value as ApiErrorDetail[])
      : undefined;
  }
  return isRecord(value) ? value : undefined;
}

export function parseApiError(value: unknown): { code?: string; message?: string; details?: Record<string, unknown> | ApiErrorDetail[] } {
  if (!isRecord(value) || !isRecord(value.error)) return {};
  return {
    code: typeof value.error.code === "string" ? value.error.code : undefined,
    message: typeof value.error.message === "string" ? value.error.message : undefined,
    details: parseErrorDetails(value.error.details),
  };
}

export function parseSuccessData(value: unknown): unknown {
  return isRecord(value) && "data" in value ? value.data : undefined;
}
