export interface RouteSegment {
  distanceMeters: number;
  durationSeconds: number;
}

export interface RouteEstimateResult {
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  estimatedFuelLiters: number;
  estimatedFuelCost: number;
}

export function calculateFuelEstimate(
  distanceMeters: number,
  fuelConsumptionKmPerLiter: number,
  fuelPricePerLiter: number
): { estimatedFuelLiters: number; estimatedFuelCost: number } {
  const distanceKm = distanceMeters / 1000;
  const estimatedFuelLiters = distanceKm / fuelConsumptionKmPerLiter;
  const estimatedFuelCost = estimatedFuelLiters * fuelPricePerLiter;

  return {
    estimatedFuelLiters,
    estimatedFuelCost,
  };
}

export function calculateRouteEstimate(
  totalDistanceMeters: number,
  totalDurationSeconds: number,
  fuelConsumptionKmPerLiter: number,
  fuelPricePerLiter: number
): RouteEstimateResult {
  const fuel = calculateFuelEstimate(
    totalDistanceMeters,
    fuelConsumptionKmPerLiter,
    fuelPricePerLiter
  );

  return {
    totalDistanceMeters,
    totalDurationSeconds,
    estimatedFuelLiters: fuel.estimatedFuelLiters,
    estimatedFuelCost: fuel.estimatedFuelCost,
  };
}

export function calculateEstimateFromSegments(
  segments: RouteSegment[],
  fuelConsumptionKmPerLiter: number,
  fuelPricePerLiter: number
): RouteEstimateResult {
  const totalDistanceMeters = segments.reduce(
    (sum, segment) => sum + Math.max(0, segment.distanceMeters),
    0
  );
  const totalDurationSeconds = segments.reduce(
    (sum, segment) => sum + Math.max(0, segment.durationSeconds),
    0
  );

  return calculateRouteEstimate(
    totalDistanceMeters,
    totalDurationSeconds,
    fuelConsumptionKmPerLiter,
    fuelPricePerLiter
  );
}

export function formatDistanceKm(distanceMeters: number): string {
  const km = distanceMeters / 1000;
  return `${km.toFixed(1)} km`;
}

export function formatDurationMinutes(durationSeconds: number): string {
  const minutes = Math.ceil(durationSeconds / 60);
  return `${minutes} menit`;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
