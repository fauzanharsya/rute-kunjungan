import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

export function createRouteResult(routePlanId = "route-1"): OptimizedRouteResult {
  return {
    routePlanId,
    orderedStops: [
      {
        id: `${routePlanId}-start`,
        routePlanId,
        orderIndex: 0,
        stopType: "start",
        customerId: null,
        nameSnapshot: "Titik Awal",
        addressSnapshot: "Jl. Awal",
        latitude: -6.2,
        longitude: 106.8,
        segmentDistanceMeters: null,
        segmentDurationSeconds: null,
      },
      {
        id: `${routePlanId}-end`,
        routePlanId,
        orderIndex: 1,
        stopType: "end",
        customerId: null,
        nameSnapshot: "Titik Akhir",
        addressSnapshot: "Jl. Akhir",
        latitude: -6.21,
        longitude: 106.81,
        segmentDistanceMeters: 1200,
        segmentDurationSeconds: 300,
      },
    ],
    estimate: {
      totalDistanceMeters: 1200,
      totalDurationSeconds: 300,
      estimatedFuelLiters: 0.03,
      estimatedFuelCost: 300,
    },
    routeGeometry: {
      type: "LineString",
      coordinates: [
        [106.8, -6.2],
        [106.81, -6.21],
      ],
    },
    googleMapsSegments: [],
    createdAt: "2026-08-11T08:00:00.000Z",
  };
}

export function createRouteSummary(routePlanId = "route-1"): RoutePlanSummary {
  return {
    routePlanId,
    createdAt: "2026-08-11T08:00:00.000Z",
    startLabel: "Titik Awal",
    startAddress: "Jl. Awal",
    endLabel: "Titik Akhir",
    endAddress: "Jl. Akhir",
    totalDistanceMeters: 1200,
    totalDurationSeconds: 300,
    estimatedFuelLiters: 0.03,
    estimatedFuelCost: 300,
  };
}
