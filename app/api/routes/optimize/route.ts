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
  unauthorizedError,
} from "@/lib/api/response";
import { validateRouteOptimizationInput } from "@/lib/validation/domain";
import { getAuthenticatedUser } from "@/lib/auth/server";
import { createRoutePlan } from "@/lib/db/route-history";
import { getOwnedCustomersByIds } from "@/lib/db/customers";
import { getVehicleFuelSettings } from "@/lib/db/settings";
import {
  isAccountOptimizeIntent,
  parseAccountOptimizeRequest,
} from "@/lib/routes/optimize-contract";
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
    getOwnedCustomersByIds,
    getVehicleFuelSettings,
    createRoutePlan,
    fetchTable: fetchOsrmTable,
    optimize: optimizeRoute,
    fetchRoute: fetchOsrmRoute,
  });
}

export async function handleOptimizeRoute(
  request: Request,
  deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    getOwnedCustomersByIds: (input: {
      userId: string;
      customerIds: string[];
    }) => Promise<Customer[]>;
    getVehicleFuelSettings: (userId: string) => Promise<VehicleFuelSettings>;
    createRoutePlan: (input: {
      userId: string;
      result: OptimizedRouteResult;
      fuelConsumptionKmPerLiter: number;
      fuelPricePerLiter: number;
    }) => Promise<OptimizedRouteResult>;
    fetchTable: typeof fetchOsrmTable;
    optimize: typeof optimizeRoute;
    fetchRoute: (
      coordinates: OsrmCoordinate[],
    ) => Promise<OsrmRouteResponse>;
  },
) {
  let requestBody: unknown;

  try {
    requestBody = (await request.json()) as unknown;
  } catch {
    return validationError([
      { field: "body", message: "Body request harus berupa JSON yang valid." },
    ]);
  }

  let body: OptimizeRequestBody;
  let accountUser: { id: string } | null = null;

  if (isAccountOptimizeIntent(requestBody)) {
    accountUser = await deps.getAuthenticatedUser();
    if (!accountUser) return unauthorizedError();

    const accountRequest = parseAccountOptimizeRequest(requestBody);
    if (!accountRequest.valid) return validationError(accountRequest.errors);

    let customers: Customer[];
    let accountSettings: VehicleFuelSettings;
    try {
      [customers, accountSettings] = await Promise.all([
        deps.getOwnedCustomersByIds({
          userId: accountUser.id,
          customerIds: accountRequest.data.customerIds,
        }),
        deps.getVehicleFuelSettings(accountUser.id),
      ]);
    } catch {
      return errorResponse(
        "INTERNAL_ERROR",
        "Gagal memuat data akun untuk optimasi.",
        500,
      );
    }

    if (customers.length !== accountRequest.data.customerIds.length) {
      return validationError([
        {
          field: "customerIds",
          message: "Satu atau lebih pelanggan tidak tersedia untuk akun ini.",
        },
      ]);
    }

    body = {
      startPoint: accountRequest.data.startPoint,
      customers,
      endPoint: accountRequest.data.endPoint,
      vehicleFuelSettings: accountSettings,
    };
  } else {
    body = requestBody as OptimizeRequestBody;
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
    osrmResult = await deps.fetchTable(points);
  } catch {
    return providerError("Gagal mengambil matrix jarak dari OSRM.");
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
    acoResult = deps.optimize(
      { distanceMatrix, startIndex, endIndex },
      acoParams,
    );
  } catch {
    return providerError("Optimasi rute gagal. Coba lagi dengan lokasi berbeda.");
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

  if (accountUser) {
    try {
      result = await deps.createRoutePlan({
        userId: accountUser.id,
        result,
        fuelConsumptionKmPerLiter: settings.fuelConsumptionKmPerLiter,
        fuelPricePerLiter: settings.fuelPricePerLiter,
      });
    } catch {
      return errorResponse(
        "INTERNAL_ERROR",
        "Gagal menyimpan riwayat rute.",
        500,
      );
    }
  }

  return successResponse(result, undefined, 200);
}
