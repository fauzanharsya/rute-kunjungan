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
  googleMapsSegments: GoogleMapsHandoffSegment[];
  createdAt: string;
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
