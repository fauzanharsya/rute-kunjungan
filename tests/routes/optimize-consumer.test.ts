import assert from "node:assert/strict";
import test from "node:test";

import {
  buildOptimizeRequest,
  consumeRouteResultSnapshot,
  isRouteResultOwnerVerified,
  parseOptimizeResponse,
  resolveOptimizeConsumerIdentity,
  saveRouteResultSnapshot,
} from "../../lib/routes/optimize-consumer";
import type { OptimizedRouteResult } from "../../types/domain";

const point = {
  label: "Toko",
  address: "Jl. Contoh",
  latitude: -6.2,
  longitude: 106.8,
  source: "manual" as const,
};

const result: OptimizedRouteResult = {
  routePlanId: "route-1",
  orderedStops: [
    {
      id: "stop-1",
      orderIndex: 0,
      stopType: "start",
      nameSnapshot: "Toko",
      addressSnapshot: "Jl. Contoh",
      latitude: -6.2,
      longitude: 106.8,
    },
  ],
  estimate: {
    totalDistanceMeters: 0,
    totalDurationSeconds: 0,
    estimatedFuelLiters: 0,
    estimatedFuelCost: 0,
  },
  googleMapsSegments: [],
  createdAt: "2026-08-11T00:00:00.000Z",
};

test("account request contains explicit intent and customer IDs only", () => {
  const request = buildOptimizeRequest({
    identity: { mode: "account", userId: "user-1" },
    startPoint: point,
    customerIds: ["customer-1"],
    customers: [],
    endPoint: point,
    vehicleFuelSettings: null,
  });
  assert.deepEqual(request, {
    mode: "account",
    startPoint: point,
    customerIds: ["customer-1"],
    endPoint: point,
  });
});

test("pending authenticated identity fails closed", () => {
  const identity = resolveOptimizeConsumerIdentity({
    status: "authenticated-initializing",
    userId: "user-1",
    profileId: null,
  });
  assert.deepEqual(identity, { mode: "unavailable" });
  assert.throws(() =>
    buildOptimizeRequest({
      identity,
      startPoint: point,
      customerIds: ["customer-1"],
      customers: [],
      endPoint: point,
      vehicleFuelSettings: null,
    }),
  );
  assert.equal(
    isRouteResultOwnerVerified({
      owner: { mode: "account", userId: "user-1" },
      status: "authenticated-initializing",
      userId: "user-1",
      profileId: null,
    }),
    false,
  );
});

test("guest request keeps customer and settings snapshots", () => {
  const request = buildOptimizeRequest({
    identity: { mode: "guest" },
    startPoint: point,
    customerIds: ["customer-1"],
    customers: [
      {
        id: "customer-1",
        name: "Ani",
        address: "Jl. Pelanggan",
        latitude: -6.21,
        longitude: 106.81,
        createdAt: "2026-08-11T00:00:00.000Z",
        updatedAt: "2026-08-11T00:00:00.000Z",
      },
    ],
    endPoint: point,
    vehicleFuelSettings: {
      fuelConsumptionKmPerLiter: 45,
      fuelPricePerLiter: 10000,
    },
  }) as Record<string, unknown>;
  assert.equal("mode" in request, false);
  assert.deepEqual(request.vehicleFuelSettings, {
    fuelConsumptionKmPerLiter: 45,
    fuelPricePerLiter: 10000,
  });
  assert.equal((request.customers as unknown[]).length, 1);
});

test("result snapshot records and consumes its exact owner", () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  saveRouteResultSnapshot(storage, { mode: "account", userId: "user-1" }, result);
  assert.deepEqual(consumeRouteResultSnapshot(storage), {
    owner: { mode: "account", userId: "user-1" },
    result,
  });
  assert.equal(consumeRouteResultSnapshot(storage), null);
});

test("account result rejects account switching and guest mismatch", () => {
  const owner = { mode: "account", userId: "account-a" } as const;
  assert.equal(
    isRouteResultOwnerVerified({
      owner,
      status: "authenticated",
      userId: "account-b",
      profileId: "account-b",
    }),
    false,
  );
  assert.equal(
    isRouteResultOwnerVerified({
      owner,
      status: "anonymous",
      userId: null,
      profileId: null,
    }),
    false,
  );
  assert.equal(
    isRouteResultOwnerVerified({
      owner,
      status: "authenticated",
      userId: "account-a",
      profileId: "account-a",
    }),
    true,
  );
});

test("guest result rejects an authenticated account", () => {
  assert.equal(
    isRouteResultOwnerVerified({
      owner: { mode: "guest" },
      status: "authenticated",
      userId: "account-a",
      profileId: "account-a",
    }),
    false,
  );
});

test("legacy ownerless result snapshot is rejected and consumed", () => {
  const values = new Map<string, string>([
    ["rutekunjungan.lastResult", JSON.stringify(result)],
  ]);
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    removeItem: (key: string) => values.delete(key),
  };
  assert.equal(consumeRouteResultSnapshot(storage), null);
  assert.equal(values.size, 0);
});

test("optimize success parser rejects malformed data", () => {
  assert.deepEqual(parseOptimizeResponse({ data: { routePlanId: "broken" } }), {
    valid: false,
    errorMessage: null,
  });
  assert.deepEqual(parseOptimizeResponse({ data: result }), {
    valid: true,
    data: result,
  });
  assert.deepEqual(
    parseOptimizeResponse({ error: { message: "OSRM tidak tersedia" } }),
    { valid: false, errorMessage: "OSRM tidak tersedia" },
  );
});
