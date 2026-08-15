import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import type {
  OptimizedRouteResult,
  GoogleMapsHandoffSegment,
  RouteGeometry,
  RoutePlanSummary,
  RouteStopSnapshot,
} from "@/types/domain";
import {
  isGoogleMapsHandoffSegment,
  isRouteGeometry,
} from "@/types/domain";

export interface CreateRoutePlanInput {
  userId: string;
  result: OptimizedRouteResult;
  fuelConsumptionKmPerLiter: number;
  fuelPricePerLiter: number;
}

export function parseRouteGeometry(
  value: Prisma.JsonValue | null,
): RouteGeometry | null {
  return isRouteGeometry(value) ? value : null;
}

export function parseGoogleMapsSegments(
  value: Prisma.JsonValue | null,
): GoogleMapsHandoffSegment[] {
  if (!Array.isArray(value)) return [];
  const entries: unknown[] = value;
  return entries.filter(isGoogleMapsHandoffSegment);
}

function serializeGoogleMapsSegments(
  segments: GoogleMapsHandoffSegment[],
): Prisma.InputJsonValue {
  return segments.map((segment) => ({
    index: segment.index,
    label: segment.label,
    origin: { ...segment.origin },
    destination: { ...segment.destination },
    waypoints: segment.waypoints.map((waypoint) => ({ ...waypoint })),
    url: segment.url,
  }));
}

function serializeRouteGeometry(
  geometry: OptimizedRouteResult["routeGeometry"],
): Prisma.InputJsonValue | typeof Prisma.DbNull {
  if (!geometry) return Prisma.DbNull;

  return {
    type: geometry.type,
    coordinates: geometry.coordinates.map(([longitude, latitude]) => [
      longitude,
      latitude,
    ]),
  };
}

function mapStopToDomain(stop: {
  id: string;
  routePlanId: string;
  orderIndex: number;
  stopType: string;
  customerId: string | null;
  nameSnapshot: string;
  addressSnapshot: string;
  latitude: { toNumber: () => number };
  longitude: { toNumber: () => number };
  segmentDistanceMeters: { toNumber: () => number } | null;
  segmentDurationSeconds: { toNumber: () => number } | null;
}): RouteStopSnapshot {
  return {
    id: stop.id,
    routePlanId: stop.routePlanId,
    orderIndex: stop.orderIndex,
    stopType: stop.stopType as "start" | "customer" | "end",
    customerId: stop.customerId,
    nameSnapshot: stop.nameSnapshot,
    addressSnapshot: stop.addressSnapshot,
    latitude: stop.latitude.toNumber(),
    longitude: stop.longitude.toNumber(),
    segmentDistanceMeters: stop.segmentDistanceMeters?.toNumber() ?? null,
    segmentDurationSeconds: stop.segmentDurationSeconds?.toNumber() ?? null,
  };
}

function mapPlanToSummary(plan: {
  id: string;
  startLabel: string;
  startAddress: string;
  endLabel: string;
  endAddress: string;
  totalDistanceMeters: { toNumber: () => number };
  totalDurationSeconds: { toNumber: () => number };
  estimatedFuelLiters: { toNumber: () => number };
  estimatedFuelCost: { toNumber: () => number };
  createdAt: Date;
}): RoutePlanSummary {
  return {
    routePlanId: plan.id,
    createdAt: plan.createdAt.toISOString(),
    startLabel: plan.startLabel,
    startAddress: plan.startAddress,
    endLabel: plan.endLabel,
    endAddress: plan.endAddress,
    totalDistanceMeters: plan.totalDistanceMeters.toNumber(),
    totalDurationSeconds: plan.totalDurationSeconds.toNumber(),
    estimatedFuelLiters: plan.estimatedFuelLiters.toNumber(),
    estimatedFuelCost: plan.estimatedFuelCost.toNumber(),
  };
}

export async function createRoutePlan({
  userId,
  result,
  fuelConsumptionKmPerLiter,
  fuelPricePerLiter,
}: CreateRoutePlanInput): Promise<OptimizedRouteResult> {
  const startStop = result.orderedStops.find((s) => s.orderIndex === 0);
  const endStop = result.orderedStops.find((s) => s.stopType === "end");

  if (!startStop || !endStop) {
    throw new RoutePlanValidationError(
      "Rute harus memiliki titik awal dan titik akhir.",
    );
  }

  const created = await prisma.routePlan.create({
    data: {
      id: result.routePlanId,
      userId,
      status: "completed",
      startLabel: startStop.nameSnapshot,
      startAddress: startStop.addressSnapshot,
      startLatitude: startStop.latitude,
      startLongitude: startStop.longitude,
      endLabel: endStop.nameSnapshot,
      endAddress: endStop.addressSnapshot,
      endLatitude: endStop.latitude,
      endLongitude: endStop.longitude,
      totalDistanceMeters: result.estimate.totalDistanceMeters,
      totalDurationSeconds: result.estimate.totalDurationSeconds,
      estimatedFuelLiters: result.estimate.estimatedFuelLiters,
      estimatedFuelCost: result.estimate.estimatedFuelCost,
      fuelConsumptionKmPerLiterSnapshot: fuelConsumptionKmPerLiter,
      fuelPricePerLiterSnapshot: fuelPricePerLiter,
      routeGeometry: serializeRouteGeometry(result.routeGeometry),
      googleMapsSegments: serializeGoogleMapsSegments(result.googleMapsSegments),
      stops: {
        create: result.orderedStops.map((stop) => ({
          orderIndex: stop.orderIndex,
          stopType: stop.stopType,
          customerId: stop.customerId ?? null,
          nameSnapshot: stop.nameSnapshot,
          addressSnapshot: stop.addressSnapshot,
          latitude: stop.latitude,
          longitude: stop.longitude,
          segmentDistanceMeters: stop.segmentDistanceMeters,
          segmentDurationSeconds: stop.segmentDurationSeconds,
        })),
      },
    },
    include: { stops: true },
  });

  return {
    routePlanId: created.id,
    orderedStops: created.stops
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map(mapStopToDomain),
    estimate: {
      totalDistanceMeters: created.totalDistanceMeters.toNumber(),
      totalDurationSeconds: created.totalDurationSeconds.toNumber(),
      estimatedFuelLiters: created.estimatedFuelLiters.toNumber(),
      estimatedFuelCost: created.estimatedFuelCost.toNumber(),
    },
    routeGeometry: parseRouteGeometry(created.routeGeometry),
    googleMapsSegments: parseGoogleMapsSegments(created.googleMapsSegments),
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listRoutePlans(
  userId: string,
): Promise<RoutePlanSummary[]> {
  const plans = await prisma.routePlan.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return plans.map(mapPlanToSummary);
}

export async function getRoutePlanWithStops({
  userId,
  routePlanId,
}: {
  userId: string;
  routePlanId: string;
}): Promise<OptimizedRouteResult | null> {
  const plan = await prisma.routePlan.findFirst({
    where: { id: routePlanId, userId },
    include: { stops: true },
  });

  if (!plan) return null;

  return {
    routePlanId: plan.id,
    orderedStops: plan.stops
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map(mapStopToDomain),
    estimate: {
      totalDistanceMeters: plan.totalDistanceMeters.toNumber(),
      totalDurationSeconds: plan.totalDurationSeconds.toNumber(),
      estimatedFuelLiters: plan.estimatedFuelLiters.toNumber(),
      estimatedFuelCost: plan.estimatedFuelCost.toNumber(),
    },
    routeGeometry: parseRouteGeometry(plan.routeGeometry),
    googleMapsSegments: parseGoogleMapsSegments(plan.googleMapsSegments),
    createdAt: plan.createdAt.toISOString(),
  };
}

export async function deleteRoutePlan({
  userId,
  routePlanId,
}: {
  userId: string;
  routePlanId: string;
}): Promise<{ id: string }> {
  const existing = await prisma.routePlan.findFirst({
    where: { id: routePlanId, userId },
  });

  if (!existing) {
    throw new RoutePlanNotFoundError();
  }

  await prisma.routePlan.delete({
    where: { id: routePlanId },
  });

  return { id: routePlanId };
}

export class RoutePlanNotFoundError extends Error {
  constructor(message = "Riwayat rute tidak ditemukan.") {
    super(message);
    this.name = "RoutePlanNotFoundError";
  }
}

export class RoutePlanValidationError extends Error {
  constructor(message = "Data riwayat rute tidak valid.") {
    super(message);
    this.name = "RoutePlanValidationError";
  }
}
