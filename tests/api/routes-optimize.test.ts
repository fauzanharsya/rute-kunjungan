import assert from "node:assert";
import { before, describe, it } from "node:test";
import type {
  OsrmCoordinate,
  OsrmRouteResponse,
} from "@/lib/osrm/client";
import type { OptimizedRouteResult } from "@/types/domain";

let handleOptimizeRoute: (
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
) => Promise<Response>;

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

const userA = { id: "user-a" };

const routeResponse: OsrmRouteResponse = {
  routes: [
    {
      distance: 2200,
      duration: 270,
      legs: [],
      geometry: {
        type: "LineString",
        coordinates: [
          [106.8, -6.2],
          [106.81, -6.21],
          [106.82, -6.22],
        ],
      },
    },
  ],
};

const fetchRoute = async (
  coordinates: OsrmCoordinate[],
): Promise<OsrmRouteResponse> => {
  assert.deepStrictEqual(coordinates, [
    { latitude: -6.2, longitude: 106.8 },
    { latitude: -6.21, longitude: 106.81 },
    { latitude: -6.22, longitude: 106.82 },
  ]);
  return routeResponse;
};

function createOptimizeRequest(): Request {
  return new Request("http://localhost/api/routes/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      startPoint: {
        label: "A",
        address: "Jl A",
        latitude: -6.2,
        longitude: 106.8,
        source: "gps",
      },
      customers: [
        {
          id: "c1",
          name: "Budi",
          address: "Jl B",
          latitude: -6.21,
          longitude: 106.81,
        },
      ],
      endPoint: {
        label: "C",
        address: "Jl C",
        latitude: -6.22,
        longitude: 106.82,
        source: "search",
      },
      vehicleFuelSettings: {
        fuelConsumptionKmPerLiter: 45,
        fuelPricePerLiter: 10000,
      },
    }),
  });
}

describe("POST /api/routes/optimize", () => {
  before(async () => {
    setupEnvironment();
    const routeModule = await import("../../app/api/routes/optimize/route");
    handleOptimizeRoute = routeModule.handleOptimizeRoute;
  });

  it("returns 400 for validation error", async () => {
    const request = new Request("http://localhost/api/routes/optimize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        startPoint: null,
        customers: [],
        endPoint: null,
        vehicleFuelSettings: {
          fuelConsumptionKmPerLiter: 45,
          fuelPricePerLiter: 10000,
        },
      }),
    });

    const response = await handleOptimizeRoute(request, {
      getAuthenticatedUser: async () => null,
      createRoutePlan: async () => {
        throw new Error("Should not be called");
      },
      fetchRoute,
    });

    assert.strictEqual(response.status, 400);
    const body = (await response.json()) as { error: { code: string } };
    assert.strictEqual(body.error.code, "VALIDATION_ERROR");
  });

  it("returns 502 when OSRM matrix contains unreachable pairs", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          distances: [
            [0, null, null],
            [null, 0, null],
            [null, null, 0],
          ],
          durations: [
            [0, null, null],
            [null, 0, null],
            [null, null, 0],
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      const response = await handleOptimizeRoute(createOptimizeRequest(), {
        getAuthenticatedUser: async () => null,
        createRoutePlan: async () => {
          throw new Error("Should not be called");
        },
        fetchRoute,
      });

      assert.strictEqual(response.status, 502);
      const body = (await response.json()) as { error: { code: string } };
      assert.strictEqual(body.error.code, "PROVIDER_ERROR");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("returns 200 with expected guest result shape", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          distances: [
            [0, 1000, 2200],
            [1000, 0, 1200],
            [2200, 1200, 0],
          ],
          durations: [
            [0, 120, 240],
            [120, 0, 150],
            [240, 150, 0],
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      const response = await handleOptimizeRoute(createOptimizeRequest(), {
        getAuthenticatedUser: async () => null,
        createRoutePlan: async () => {
          throw new Error("Should not be called");
        },
        fetchRoute,
      });

      assert.strictEqual(response.status, 200);
      const body = (await response.json()) as {
        data: {
          routePlanId: string;
          orderedStops: Array<{ stopType: string; orderIndex: number }>;
          estimate: {
            totalDistanceMeters: number;
            totalDurationSeconds: number;
            estimatedFuelLiters: number;
            estimatedFuelCost: number;
          };
          googleMapsSegments: unknown[];
          routeGeometry: {
            type: string;
            coordinates: [number, number][];
          };
          createdAt: string;
        };
      };

      assert.strictEqual(body.data.orderedStops.length, 3);
      assert.strictEqual(body.data.orderedStops[0]?.stopType, "start");
      assert.strictEqual(body.data.orderedStops[1]?.stopType, "customer");
      assert.strictEqual(body.data.orderedStops[2]?.stopType, "end");
      assert.strictEqual(body.data.estimate.totalDistanceMeters, 2200);
      assert.deepStrictEqual(
        body.data.routeGeometry,
        routeResponse.routes[0]?.geometry,
      );
      assert.ok(body.data.routePlanId.length > 0);
      assert.ok(body.data.createdAt.length > 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("returns 502 when OSRM route geometry is missing", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          distances: [
            [0, 1000, 2200],
            [1000, 0, 1200],
            [2200, 1200, 0],
          ],
          durations: [
            [0, 120, 240],
            [120, 0, 150],
            [240, 150, 0],
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      const response = await handleOptimizeRoute(createOptimizeRequest(), {
        getAuthenticatedUser: async () => null,
        createRoutePlan: async () => {
          throw new Error("Should not be called");
        },
        fetchRoute: async () => ({ routes: [] }),
      });

      assert.strictEqual(response.status, 502);
      const body = (await response.json()) as {
        error: { code: string; message: string };
      };
      assert.strictEqual(body.error.code, "PROVIDER_ERROR");
      assert.match(body.error.message, /Geometri rute jalan/);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("persists result to account history when user is authenticated", async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          code: "Ok",
          distances: [
            [0, 1000, 2200],
            [1000, 0, 1200],
            [2200, 1200, 0],
          ],
          durations: [
            [0, 120, 240],
            [120, 0, 150],
            [240, 150, 0],
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    try {
      let persistedUserId: string | undefined;
      let persistedFuelConsumption: number | undefined;
      let persistedFuelPrice: number | undefined;
      let persistedResult: OptimizedRouteResult | undefined;

      const createRoutePlan = async (input: {
        userId: string;
        result: OptimizedRouteResult;
        fuelConsumptionKmPerLiter: number;
        fuelPricePerLiter: number;
      }) => {
        persistedUserId = input.userId;
        persistedFuelConsumption = input.fuelConsumptionKmPerLiter;
        persistedFuelPrice = input.fuelPricePerLiter;
        persistedResult = input.result;
        return {
          ...input.result,
          routePlanId: "persisted-route-plan-id",
        };
      };

      const response = await handleOptimizeRoute(createOptimizeRequest(), {
        getAuthenticatedUser: async () => userA,
        createRoutePlan,
        fetchRoute,
      });

      assert.strictEqual(response.status, 200);
      const body = (await response.json()) as {
        data: { routePlanId: string };
      };
      assert.strictEqual(body.data.routePlanId, "persisted-route-plan-id");
      assert.strictEqual(persistedUserId, userA.id);
      assert.strictEqual(persistedFuelConsumption, 45);
      assert.strictEqual(persistedFuelPrice, 10000);
      assert.deepStrictEqual(
        persistedResult?.routeGeometry,
        routeResponse.routes[0]?.geometry,
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
