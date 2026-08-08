import { randomUUID } from "node:crypto";
import { optimizeRoute } from "@/lib/aco";
import { defaultAcoParams } from "@/lib/aco/params";
import {
  fetchOsrmRoute,
  fetchOsrmTable,
  hasUnreachablePairs,
  type OsrmCoordinate,
  type OsrmRouteResponse,
} from "@/lib/osrm/client";
import { calculateRouteEstimate } from "@/lib/routes/estimates";
import {
  providerError,
  successResponse,
  validationError,
  errorResponse,
} from "@/lib/api/response";
import { validateRouteOptimizationInput } from "@/lib/validation/domain";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createRoutePlan } from "@/lib/db/route-history";
import type {
  Customer,
  LocationPoint,
  OptimizedRouteResult,
  RouteEstimate,
  RouteStopSnapshot,
  VehicleFuelSettings,
} from "@/types/domain";

interface OptimizeRequestBody {
  startPoint: LocationPoint;
  customers: Pick<Customer, "id" | "name" | "address" | "latitude" | "longitude">[];
  endPoint: LocationPoint;
  vehicleFuelSettings?: VehicleFuelSettings;
}

interface RoutePoint {
  name: string;
  address: string;
  latitude: number;
  longitude: number;
}

const defaultVehicleFuelSettings: VehicleFuelSettings = {
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
  fuelType: "Pertalite",
};

function resolveVehicleFuelSettings(
  input?: VehicleFuelSettings
): VehicleFuelSettings {
  if (!input) return defaultVehicleFuelSettings;

  return {
    fuelConsumptionKmPerLiter:
      input.fuelConsumptionKmPerLiter > 0
        ? input.fuelConsumptionKmPerLiter
        : defaultVehicleFuelSettings.fuelConsumptionKmPerLiter,
    fuelPricePerLiter:
      input.fuelPricePerLiter >= 0
        ? input.fuelPricePerLiter
        : defaultVehicleFuelSettings.fuelPricePerLiter,
    fuelType: input.fuelType ?? defaultVehicleFuelSettings.fuelType,
  };
}

export async function POST(request: Request) {
  return handleOptimizeRoute(request, {
    getAuthenticatedUser,
    createRoutePlan,
    fetchRoute: fetchOsrmRoute,
  });
}

export async function handleOptimizeRoute(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    createRoutePlan: (input: {
      userId: string;
      result: OptimizedRouteResult;
      fuelConsumptionKmPerLiter: number;
      fuelPricePerLiter: number;
    }) => Promise<OptimizedRouteResult>;
    fetchRoute: (
      coordinates: OsrmCoordinate[],
    ) => Promise<OsrmRouteResponse>;
  },
) {
  let body: OptimizeRequestBody;

  try {
    body = (await request.json()) as OptimizeRequestBody;
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }

  const validation = validateRouteOptimizationInput(body);
  if (!validation.valid) {
    return validationError(validation.errors);
  }

  const settings = resolveVehicleFuelSettings(body.vehicleFuelSettings);

  const points: RoutePoint[] = [
    {
      name: body.startPoint.label,
      address: body.startPoint.address,
      latitude: body.startPoint.latitude,
      longitude: body.startPoint.longitude,
    },
    ...body.customers.map((customer) => ({
      name: customer.name,
      address: customer.address,
      latitude: customer.latitude,
      longitude: customer.longitude,
    })),
    {
      name: body.endPoint.label,
      address: body.endPoint.address,
      latitude: body.endPoint.latitude,
      longitude: body.endPoint.longitude,
    },
  ];

  let osrmResult: {
    distancesMeters: (number | null)[][];
    durationsSeconds: (number | null)[][];
  };

  try {
    osrmResult = await fetchOsrmTable(points);
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengambil matrix jarak dari OSRM.";
    return providerError(message);
  }

  if (hasUnreachablePairs(osrmResult.distancesMeters)) {
    return providerError(
      "Terdapat lokasi yang tidak terhubung oleh jalan. Periksa kembali titik awal, pelanggan, dan titik akhir.",
    );
  }

  const distanceMatrix = osrmResult.distancesMeters.map((row) =>
    row.map((value) => (value === null ? Infinity : value)),
  );

  const customerCount = body.customers.length;
  const startIndex = 0;
  const endIndex = customerCount + 1;

  const acoParams = {
    ...defaultAcoParams(),
    iterations: Math.min(100, Math.max(20, customerCount * 20)),
    ants: Math.min(10, Math.max(2, customerCount + 1)),
  };

  let acoResult: { bestTour: number[]; bestDistance: number };

  try {
    acoResult = optimizeRoute(
      { distanceMatrix, startIndex, endIndex },
      acoParams,
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Optimasi rute gagal. Coba lagi dengan lokasi berbeda.";
    return providerError(message);
  }

  const orderedStops: RouteStopSnapshot[] = acoResult.bestTour.map(
    (pointIndex, tourIndex) => {
      const isStart = pointIndex === startIndex;
      const isEnd = pointIndex === endIndex;
      const isCustomer = !isStart && !isEnd;
      const customer = isCustomer
        ? body.customers[pointIndex - 1]
        : undefined;
      const point = points[pointIndex];

      if (!point) {
        throw new Error("Index hasil ACO di luar jangkauan titik rute");
      }

      const previousIndex =
        tourIndex > 0 ? acoResult.bestTour[tourIndex - 1] : undefined;
      const segmentDistanceMeters =
        previousIndex !== undefined
          ? osrmResult.distancesMeters[previousIndex]?.[pointIndex] ?? null
          : null;
      const segmentDurationSeconds =
        previousIndex !== undefined
          ? osrmResult.durationsSeconds[previousIndex]?.[pointIndex] ?? null
          : null;

      return {
        id: randomUUID(),
        orderIndex: tourIndex,
        stopType: isStart ? "start" : isEnd ? "end" : "customer",
        customerId: customer?.id ?? null,
        nameSnapshot: isCustomer ? customer?.name ?? "" : point.name,
        addressSnapshot: isCustomer ? customer?.address ?? "" : point.address,
        latitude: point.latitude,
        longitude: point.longitude,
        segmentDistanceMeters,
        segmentDurationSeconds,
      };
    },
  );

  let routeGeometry: OptimizedRouteResult["routeGeometry"];

  try {
    const routeResult = await deps.fetchRoute(
      orderedStops.map((stop) => ({
        latitude: stop.latitude,
        longitude: stop.longitude,
      })),
    );
    routeGeometry = routeResult.routes[0]?.geometry;

    if (!routeGeometry) {
      return providerError(
        "Geometri rute jalan dari OSRM tidak tersedia atau tidak valid.",
      );
    }
  } catch {
    return providerError(
      "Gagal mengambil geometri rute jalan dari OSRM. Silakan coba lagi.",
    );
  }

  const totalDistanceMeters = orderedStops.reduce(
    (sum, stop) => sum + (stop.segmentDistanceMeters ?? 0),
    0,
  );
  const totalDurationSeconds = orderedStops.reduce(
    (sum, stop) => sum + (stop.segmentDurationSeconds ?? 0),
    0,
  );

  const estimate: RouteEstimate = calculateRouteEstimate(
    totalDistanceMeters,
    totalDurationSeconds,
    settings.fuelConsumptionKmPerLiter,
    settings.fuelPricePerLiter,
  );

  let result: OptimizedRouteResult = {
    routePlanId: randomUUID(),
    orderedStops,
    estimate,
    routeGeometry,
    googleMapsSegments: [],
    createdAt: new Date().toISOString(),
  };

  const user = await deps.getAuthenticatedUser();
  if (user) {
    try {
      result = await deps.createRoutePlan({
        userId: user.id,
        result,
        fuelConsumptionKmPerLiter: settings.fuelConsumptionKmPerLiter,
        fuelPricePerLiter: settings.fuelPricePerLiter,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Gagal menyimpan riwayat rute.";
      return errorResponse("INTERNAL_ERROR", message, 500);
    }
  }

  return successResponse(result, undefined, 200);
}
