import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import type { OptimizedRouteResult } from "@/types/domain";

interface RoutePlanClientMock {
  create: (args: { data: Record<string, unknown> }) => Promise<CreatedPlan>;
  findFirst: (args: unknown) => Promise<CreatedPlan | null>;
}

interface CreatedPlan {
  id: string;
  createdAt: Date;
  routeGeometry: unknown;
  totalDistanceMeters: { toNumber: () => number };
  totalDurationSeconds: { toNumber: () => number };
  estimatedFuelLiters: { toNumber: () => number };
  estimatedFuelCost: { toNumber: () => number };
  stops: CreatedStop[];
}

interface CreatedStop {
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
}

let createRoutePlan: typeof import("@/lib/db/route-history").createRoutePlan;
let getRoutePlanWithStops: typeof import("@/lib/db/route-history").getRoutePlanWithStops;
let routePlanClient: RoutePlanClientMock;

const decimal = (value: number) => ({ toNumber: () => value });

const geometry = {
  type: "LineString" as const,
  coordinates: [
    [106.8, -6.2],
    [106.81, -6.21],
  ] as [number, number][],
};

function createResult(): OptimizedRouteResult {
  return {
    routePlanId: "route-plan-1",
    orderedStops: [
      {
        id: "stop-start",
        orderIndex: 0,
        stopType: "start",
        customerId: null,
        nameSnapshot: "Awal",
        addressSnapshot: "Jl. Awal",
        latitude: -6.2,
        longitude: 106.8,
        segmentDistanceMeters: null,
        segmentDurationSeconds: null,
      },
      {
        id: "stop-end",
        orderIndex: 1,
        stopType: "end",
        customerId: null,
        nameSnapshot: "Akhir",
        addressSnapshot: "Jl. Akhir",
        latitude: -6.21,
        longitude: 106.81,
        segmentDistanceMeters: 1500,
        segmentDurationSeconds: 240,
      },
    ],
    estimate: {
      totalDistanceMeters: 1500,
      totalDurationSeconds: 240,
      estimatedFuelLiters: 0.033,
      estimatedFuelCost: 330,
    },
    routeGeometry: geometry,
    googleMapsSegments: [],
    createdAt: "2026-08-07T00:00:00.000Z",
  };
}

function createPersistedPlan(routeGeometry: unknown): CreatedPlan {
  return {
    id: "route-plan-1",
    createdAt: new Date("2026-08-07T00:00:00.000Z"),
    routeGeometry,
    totalDistanceMeters: decimal(1500),
    totalDurationSeconds: decimal(240),
    estimatedFuelLiters: decimal(0.033),
    estimatedFuelCost: decimal(330),
    stops: [
      {
        id: "stop-start",
        routePlanId: "route-plan-1",
        orderIndex: 0,
        stopType: "start",
        customerId: null,
        nameSnapshot: "Awal",
        addressSnapshot: "Jl. Awal",
        latitude: decimal(-6.2),
        longitude: decimal(106.8),
        segmentDistanceMeters: null,
        segmentDurationSeconds: null,
      },
      {
        id: "stop-end",
        routePlanId: "route-plan-1",
        orderIndex: 1,
        stopType: "end",
        customerId: null,
        nameSnapshot: "Akhir",
        addressSnapshot: "Jl. Akhir",
        latitude: decimal(-6.21),
        longitude: decimal(106.81),
        segmentDistanceMeters: decimal(1500),
        segmentDurationSeconds: decimal(240),
      },
    ],
  };
}

before(async () => {
  process.env.DATABASE_URL = "postgresql://localhost/test";
  process.env.DIRECT_URL = "postgresql://localhost/test";
  const historyModule = await import("@/lib/db/route-history");
  const clientModule = await import("@/lib/db/client");
  createRoutePlan = historyModule.createRoutePlan;
  getRoutePlanWithStops = historyModule.getRoutePlanWithStops;
  routePlanClient = clientModule.prisma.routePlan as unknown as RoutePlanClientMock;
});

describe("route history geometry persistence", () => {
  it("writes JSONB geometry and maps it back after account history creation", async () => {
    const originalCreate = routePlanClient.create;
    let persistedData: Record<string, unknown> | undefined;
    routePlanClient.create = async (args) => {
      persistedData = args.data;
      return createPersistedPlan(geometry);
    };

    try {
      const result = await createRoutePlan({
        userId: "00000000-0000-0000-0000-000000000001",
        result: createResult(),
        fuelConsumptionKmPerLiter: 45,
        fuelPricePerLiter: 10000,
      });

      assert.deepStrictEqual(persistedData?.routeGeometry, geometry);
      assert.deepStrictEqual(result.routeGeometry, geometry);
    } finally {
      routePlanClient.create = originalCreate;
    }
  });

  it("maps null legacy account geometry to null", async () => {
    const originalFindFirst = routePlanClient.findFirst;
    routePlanClient.findFirst = async () => createPersistedPlan(null);

    try {
      const result = await getRoutePlanWithStops({
        userId: "00000000-0000-0000-0000-000000000001",
        routePlanId: "route-plan-1",
      });

      assert.ok(result);
      assert.strictEqual(result.routeGeometry, null);
    } finally {
      routePlanClient.findFirst = originalFindFirst;
    }
  });

  it("maps malformed persisted geometry to null", async () => {
    const originalFindFirst = routePlanClient.findFirst;
    routePlanClient.findFirst = async () =>
      createPersistedPlan({ type: "LineString", coordinates: [[106.8]] });

    try {
      const result = await getRoutePlanWithStops({
        userId: "00000000-0000-0000-0000-000000000001",
        routePlanId: "route-plan-1",
      });

      assert.ok(result);
      assert.strictEqual(result.routeGeometry, null);
    } finally {
      routePlanClient.findFirst = originalFindFirst;
    }
  });
});
