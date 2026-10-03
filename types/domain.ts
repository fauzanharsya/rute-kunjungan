export type LocationPointSource =
  | "gps"
  | "map"
  | "search"
  | "saved_address"
  | "customer"
  | "manual";

export interface LocationPoint {
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  source: LocationPointSource;
}

export interface Customer {
  id: string;
  userId?: string;
  name: string;
  address: string;
  phone?: string | null;
  notes?: string | null;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
  updatedAt: string;
}

export interface SavedAddress {
  id: string;
  userId?: string;
  label: string;
  category?: string | null;
  address: string;
  latitude: number;
  longitude: number;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleFuelSettings {
  id?: string;
  userId?: string;
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
  fuelType?: string | null;
  updatedAt?: string;
}

export type RoutePlanDraftStep =
  | "start"
  | "customers"
  | "end"
  | "confirm"
  | "result";

export type EndPointMode = "same_as_start" | "different_location";

export interface RoutePlanDraft {
  id: string;
  currentStep: RoutePlanDraftStep;
  maxReachedStep?: 1 | 2 | 3 | 4 | 5;
  startPoint: LocationPoint | null;
  selectedCustomerIds: string[];
  endPoint: LocationPoint | null;
  endPointMode: EndPointMode;
  updatedAt: string;
}

export interface RouteEstimate {
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  estimatedFuelLiters: number;
  estimatedFuelCost: number;
}

export interface RouteGeometry {
  type: "LineString";
  coordinates: [longitude: number, latitude: number][];
}

export function isRouteGeometry(value: unknown): value is RouteGeometry {
  if (typeof value !== "object" || value === null) return false;

  const geometry = value as { type?: unknown; coordinates?: unknown };
  if (geometry.type !== "LineString" || !Array.isArray(geometry.coordinates)) {
    return false;
  }

  if (geometry.coordinates.length < 2) return false;

  return geometry.coordinates.every((coordinate) => {
    if (!Array.isArray(coordinate) || coordinate.length !== 2) return false;

    const [longitude, latitude] = coordinate;
    return (
      typeof longitude === "number" &&
      Number.isFinite(longitude) &&
      longitude >= -180 &&
      longitude <= 180 &&
      typeof latitude === "number" &&
      Number.isFinite(latitude) &&
      latitude >= -90 &&
      latitude <= 90
    );
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegativeInteger(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value >= 0;
}

function isValidLatitude(value: unknown): value is number {
  return isFiniteNumber(value) && value >= -90 && value <= 90;
}

function isValidLongitude(value: unknown): value is number {
  return isFiniteNumber(value) && value >= -180 && value <= 180;
}

function isLocationPoint(value: unknown): value is LocationPoint {
  if (!isRecord(value)) return false;

  return (
    typeof value.label === "string" &&
    typeof value.address === "string" &&
    isValidLatitude(value.latitude) &&
    isValidLongitude(value.longitude) &&
    (value.source === "gps" ||
      value.source === "map" ||
      value.source === "search" ||
      value.source === "saved_address" ||
      value.source === "customer" ||
      value.source === "manual")
  );
}

export interface RouteStopSnapshot {
  id: string;
  routePlanId?: string;
  orderIndex: number;
  stopType: "start" | "customer" | "end";
  customerId?: string | null;
  nameSnapshot: string;
  addressSnapshot: string;
  latitude: number;
  longitude: number;
  segmentDistanceMeters?: number | null;
  segmentDurationSeconds?: number | null;
}

export interface GoogleMapsHandoffSegment {
  index: number;
  label: string;
  origin: LocationPoint;
  destination: LocationPoint;
  waypoints: LocationPoint[];
  url: string;
}

export interface OptimizedRouteResult {
  routePlanId: string;
  orderedStops: RouteStopSnapshot[];
  estimate: RouteEstimate;
  routeGeometry?: RouteGeometry | null;
  googleMapsSegments: GoogleMapsHandoffSegment[];
  createdAt: string;
}

function isRouteStopSnapshot(value: unknown): value is RouteStopSnapshot {
  if (!isRecord(value)) return false;

  if (
    typeof value.id !== "string" ||
    !isNonNegativeInteger(value.orderIndex) ||
    (value.stopType !== "start" &&
      value.stopType !== "customer" &&
      value.stopType !== "end") ||
    typeof value.nameSnapshot !== "string" ||
    typeof value.addressSnapshot !== "string" ||
    !isValidLatitude(value.latitude) ||
    !isValidLongitude(value.longitude)
  ) {
    return false;
  }

  if ("routePlanId" in value && typeof value.routePlanId !== "string") {
    return false;
  }
  if (
    "customerId" in value &&
    value.customerId !== null &&
    typeof value.customerId !== "string"
  ) {
    return false;
  }
  if (
    "segmentDistanceMeters" in value &&
    value.segmentDistanceMeters !== null &&
    (!isFiniteNumber(value.segmentDistanceMeters) ||
      value.segmentDistanceMeters < 0)
  ) {
    return false;
  }
  if (
    "segmentDurationSeconds" in value &&
    value.segmentDurationSeconds !== null &&
    (!isFiniteNumber(value.segmentDurationSeconds) ||
      value.segmentDurationSeconds < 0)
  ) {
    return false;
  }

  return true;
}

export function isGoogleMapsHandoffSegment(
  value: unknown,
): value is GoogleMapsHandoffSegment {
  if (!isRecord(value)) return false;

  return (
    isNonNegativeInteger(value.index) &&
    typeof value.label === "string" &&
    isLocationPoint(value.origin) &&
    isLocationPoint(value.destination) &&
    Array.isArray(value.waypoints) &&
    value.waypoints.every(isLocationPoint) &&
    typeof value.url === "string"
  );
}

export function isOptimizedRouteResult(
  value: unknown,
): value is OptimizedRouteResult {
  if (!isRecord(value)) return false;

  if (
    typeof value.routePlanId !== "string" ||
    !Array.isArray(value.orderedStops) ||
    !isRecord(value.estimate) ||
    !isFiniteNumber(value.estimate.totalDistanceMeters) ||
    value.estimate.totalDistanceMeters < 0 ||
    !isFiniteNumber(value.estimate.totalDurationSeconds) ||
    value.estimate.totalDurationSeconds < 0 ||
    !isFiniteNumber(value.estimate.estimatedFuelLiters) ||
    value.estimate.estimatedFuelLiters < 0 ||
    !isFiniteNumber(value.estimate.estimatedFuelCost) ||
    value.estimate.estimatedFuelCost < 0 ||
    !Array.isArray(value.googleMapsSegments) ||
    typeof value.createdAt !== "string"
  ) {
    return false;
  }

  if (
    "routeGeometry" in value &&
    value.routeGeometry !== null &&
    !isRouteGeometry(value.routeGeometry)
  ) {
    return false;
  }

  return (
    value.orderedStops.length > 0 &&
    value.orderedStops.every(isRouteStopSnapshot) &&
    value.googleMapsSegments.every(isGoogleMapsHandoffSegment)
  );
}

export interface RoutePlanSummary {
  routePlanId: string;
  createdAt: string;
  startLabel: string;
  startAddress: string;
  endLabel: string;
  endAddress: string;
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  estimatedFuelLiters: number;
  estimatedFuelCost: number;
}
