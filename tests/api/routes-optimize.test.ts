import assert from "node:assert";
import { before, describe, it } from "node:test";
import type { OsrmCoordinate, OsrmRouteResponse } from "@/lib/osrm/client";
import type { AcoInput, AcoParams, AcoResult } from "@/lib/aco/types";
import type {
  Customer,
  OptimizedRouteResult,
  VehicleFuelSettings,
} from "@/types/domain";

interface OptimizeDeps {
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
  fetchTable: (coordinates: OsrmCoordinate[]) => Promise<{
    distancesMeters: (number | null)[][];
    durationsSeconds: (number | null)[][];
  }>;
  optimize: (input: AcoInput, params: AcoParams) => AcoResult;
  fetchRoute: (coordinates: OsrmCoordinate[]) => Promise<OsrmRouteResponse>;
}

let handleOptimizeRoute: (
  request: Request,
  deps: OptimizeDeps,
) => Promise<Response>;

const user = { id: "user-a" };
const ownedCustomer: Customer = {
  id: "owned-customer",
  userId: user.id,
  name: "Pelanggan DB",
  address: "Alamat DB",
  phone: null,
  notes: null,
  latitude: -6.21,
  longitude: 106.81,
  createdAt: "2026-08-11T00:00:00.000Z",
  updatedAt: "2026-08-11T00:00:00.000Z",
};
const accountSettings: VehicleFuelSettings = {
  userId: user.id,
  fuelConsumptionKmPerLiter: 20,
  fuelPricePerLiter: 12000,
  fuelType: "Pertamax",
};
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

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

function guestRequest(): Request {
  return new Request("http://localhost/api/routes/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      startPoint: {
        label: "Awal",
        address: "Jl A",
        latitude: -6.2,
        longitude: 106.8,
        source: "gps",
      },
      customers: [
        {
          id: "guest-customer",
          name: "Pelanggan Guest",
          address: "Jl B",
          latitude: -6.21,
          longitude: 106.81,
        },
      ],
      endPoint: {
        label: "Akhir",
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

function accountRequest(customerIds = [ownedCustomer.id]): Request {
  return new Request("http://localhost/api/routes/optimize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "account",
      startPoint: {
        label: "Awal",
        address: "Jl A",
        latitude: -6.2,
        longitude: 106.8,
        source: "gps",
      },
      customerIds,
      customers: [
        {
          id: ownedCustomer.id,
          name: "Nilai Klien",
          address: "Alamat Klien",
          latitude: 1,
          longitude: 1,
        },
      ],
      endPoint: {
        label: "Akhir",
        address: "Jl C",
        latitude: -6.22,
        longitude: 106.82,
        source: "search",
      },
      vehicleFuelSettings: {
        fuelConsumptionKmPerLiter: 1,
        fuelPricePerLiter: 1,
      },
    }),
  });
}

function tableResponse(): Response {
  return new Response(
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
}

function createDeps(overrides: Partial<OptimizeDeps> = {}): OptimizeDeps {
  return {
    getAuthenticatedUser: async () => null,
    getOwnedCustomersByIds: async () => {
      throw new Error("Owned customers must not be loaded");
    },
    getVehicleFuelSettings: async () => {
      throw new Error("Account settings must not be loaded");
    },
    createRoutePlan: async () => {
      throw new Error("Route plan must not be persisted");
    },
    fetchTable: async () => ({
      distancesMeters: [
        [0, 1000, 2200],
        [1000, 0, 1200],
        [2200, 1200, 0],
      ],
      durationsSeconds: [
        [0, 120, 240],
        [120, 0, 150],
        [240, 150, 0],
      ],
    }),
    optimize: (input) => ({
      bestTour: [input.startIndex, 1, input.endIndex],
      bestDistance: 2200,
    }),
    fetchRoute: async () => routeResponse,
    ...overrides,
  };
}

async function withOsrmTable<T>(work: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => tableResponse();
  try {
    return await work();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

describe("POST /api/routes/optimize", () => {
  before(async () => {
    setupEnvironment();
    const routeModule = await import("../../app/api/routes/optimize/route");
    handleOptimizeRoute = routeModule.handleOptimizeRoute;
  });

  it("keeps the legacy guest snapshot and settings contract", async () => {
    let authChecked = false;
    const response = await withOsrmTable(() =>
      handleOptimizeRoute(
        guestRequest(),
        createDeps({
          getAuthenticatedUser: async () => {
            authChecked = true;
            return user;
          },
        }),
      ),
    );

    assert.strictEqual(response.status, 200);
    assert.strictEqual(authChecked, false);
    const body = (await response.json()) as {
      data: OptimizedRouteResult;
    };
    assert.strictEqual(body.data.orderedStops.length, 3);
    assert.strictEqual(body.data.orderedStops[1]?.nameSnapshot, "Pelanggan Guest");
    assert.deepStrictEqual(body.data.routeGeometry, routeResponse.routes[0]?.geometry);
    assert.ok(
      Math.abs(body.data.estimate.estimatedFuelCost - 488.8888888888889) < 1e-9,
    );
  });

  it("returns 401 for account intent without a verified session", async () => {
    const response = await handleOptimizeRoute(
      accountRequest(),
      createDeps({ getAuthenticatedUser: async () => null }),
    );
    assert.strictEqual(response.status, 401);
    const body = (await response.json()) as { error: { code: string } };
    assert.strictEqual(body.error.code, "UNAUTHORIZED");
  });

  it("rejects missing or foreign customer IDs from the owned bulk lookup", async () => {
    let lookupInput: { userId: string; customerIds: string[] } | undefined;
    const response = await handleOptimizeRoute(
      accountRequest([ownedCustomer.id, "foreign-customer"]),
      createDeps({
        getAuthenticatedUser: async () => user,
        getOwnedCustomersByIds: async (input) => {
          lookupInput = input;
          return [ownedCustomer];
        },
        getVehicleFuelSettings: async () => accountSettings,
      }),
    );

    assert.deepStrictEqual(lookupInput, {
      userId: user.id,
      customerIds: [ownedCustomer.id, "foreign-customer"],
    });
    assert.strictEqual(response.status, 400);
    const body = (await response.json()) as { error: { code: string } };
    assert.strictEqual(body.error.code, "VALIDATION_ERROR");
  });

  it("uses owned customer snapshots and server settings, then persists for that user", async () => {
    let persisted:
      | {
          userId: string;
          result: OptimizedRouteResult;
          fuelConsumptionKmPerLiter: number;
          fuelPricePerLiter: number;
        }
      | undefined;
    const response = await withOsrmTable(() =>
      handleOptimizeRoute(
        accountRequest(),
        createDeps({
          getAuthenticatedUser: async () => user,
          getOwnedCustomersByIds: async (input) => {
            assert.deepStrictEqual(input, {
              userId: user.id,
              customerIds: [ownedCustomer.id],
            });
            return [ownedCustomer];
          },
          getVehicleFuelSettings: async (userId) => {
            assert.strictEqual(userId, user.id);
            return accountSettings;
          },
          fetchRoute: async (coordinates) => {
            assert.deepStrictEqual(coordinates, [
              { latitude: -6.2, longitude: 106.8 },
              { latitude: ownedCustomer.latitude, longitude: ownedCustomer.longitude },
              { latitude: -6.22, longitude: 106.82 },
            ]);
            return routeResponse;
          },
          createRoutePlan: async (input) => {
            persisted = input;
            return { ...input.result, routePlanId: "persisted-plan" };
          },
        }),
      ),
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: OptimizedRouteResult };
    assert.strictEqual(body.data.routePlanId, "persisted-plan");
    assert.strictEqual(body.data.orderedStops[1]?.nameSnapshot, ownedCustomer.name);
    assert.strictEqual(body.data.orderedStops[1]?.addressSnapshot, ownedCustomer.address);
    assert.ok(Math.abs(body.data.estimate.estimatedFuelLiters - 0.11) < 1e-9);
    assert.ok(Math.abs(body.data.estimate.estimatedFuelCost - 1320) < 1e-9);
    assert.strictEqual(persisted?.userId, user.id);
    assert.strictEqual(persisted?.fuelConsumptionKmPerLiter, 20);
    assert.strictEqual(persisted?.fuelPricePerLiter, 12000);
  });

  it("never persists guest optimization even when account auth would exist", async () => {
    let persisted = false;
    const response = await withOsrmTable(() =>
      handleOptimizeRoute(
        guestRequest(),
        createDeps({
          getAuthenticatedUser: async () => user,
          createRoutePlan: async (input) => {
            persisted = true;
            return input.result;
          },
        }),
      ),
    );
    assert.strictEqual(response.status, 200);
    assert.strictEqual(persisted, false);
  });

  it("returns 400 for invalid guest input", async () => {
    const response = await handleOptimizeRoute(
      new Request("http://localhost/api/routes/optimize", {
        method: "POST",
        body: JSON.stringify({ startPoint: null, customers: [], endPoint: null }),
      }),
      createDeps(),
    );
    assert.strictEqual(response.status, 400);
  });

  it("returns 502 when the OSRM matrix has unreachable pairs", async () => {
    const response = await handleOptimizeRoute(
      guestRequest(),
      createDeps({
        fetchTable: async () => ({
          distancesMeters: [
            [0, null, null],
            [null, 0, null],
            [null, null, 0],
          ],
          durationsSeconds: [
            [0, null, null],
            [null, 0, null],
            [null, null, 0],
          ],
        }),
      }),
    );
    assert.strictEqual(response.status, 502);
  });

  it("returns 502 when route geometry is unavailable", async () => {
    const response = await withOsrmTable(() =>
      handleOptimizeRoute(
        guestRequest(),
        createDeps({ fetchRoute: async () => ({ routes: [] }) }),
      ),
    );
    assert.strictEqual(response.status, 502);
    const body = (await response.json()) as { error: { code: string } };
    assert.strictEqual(body.error.code, "PROVIDER_ERROR");
  });

  it("sanitizes OSRM table dependency errors", async () => {
    const sentinel = "OSRM_TABLE_SECRET_7f9b";
    const response = await handleOptimizeRoute(
      guestRequest(),
      createDeps({
        fetchTable: async () => {
          throw new Error(sentinel);
        },
      }),
    );

    assert.strictEqual(response.status, 502);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "PROVIDER_ERROR");
    assert.strictEqual(
      body.error.message,
      "Gagal mengambil matrix jarak dari OSRM.",
    );
    assert.ok(!JSON.stringify(body).includes(sentinel));
  });

  it("sanitizes ACO optimizer errors", async () => {
    const sentinel = "ACO_OPTIMIZER_SECRET_2c4d";
    const response = await handleOptimizeRoute(
      guestRequest(),
      createDeps({
        optimize: () => {
          throw new Error(sentinel);
        },
      }),
    );

    assert.strictEqual(response.status, 502);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "PROVIDER_ERROR");
    assert.strictEqual(
      body.error.message,
      "Optimasi rute gagal. Coba lagi dengan lokasi berbeda.",
    );
    assert.ok(!JSON.stringify(body).includes(sentinel));
  });

  it("sanitizes account route-plan persistence errors", async () => {
    const sentinel = "ROUTE_PLAN_PRISMA_SECRET_5a1e";
    const response = await handleOptimizeRoute(
      accountRequest(),
      createDeps({
        getAuthenticatedUser: async () => user,
        getOwnedCustomersByIds: async () => [ownedCustomer],
        getVehicleFuelSettings: async () => accountSettings,
        createRoutePlan: async () => {
          throw new Error(sentinel);
        },
      }),
    );

    assert.strictEqual(response.status, 500);
    const body = (await response.json()) as {
      error: { code: string; message: string };
    };
    assert.strictEqual(body.error.code, "INTERNAL_ERROR");
    assert.strictEqual(body.error.message, "Gagal menyimpan riwayat rute.");
    assert.ok(!JSON.stringify(body).includes(sentinel));
  });
});
