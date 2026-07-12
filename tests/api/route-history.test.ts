import assert from "node:assert";
import { before, describe, it } from "node:test";
import { RoutePlanNotFoundError } from "@/lib/db/route-history";
import type { OptimizedRouteResult, RoutePlanSummary } from "@/types/domain";

interface HistoryCollectionHandlers {
  handleGetRouteHistory: (deps: {
    getAuthenticatedUser: () => Promise<{ id: string } | null>;
    listRoutePlans: (userId: string) => Promise<RoutePlanSummary[]>;
  }) => Promise<Response>;
}

interface HistoryDetailHandlers {
  handleGetRoutePlanDetail: (
    routePlanId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      getRoutePlanWithStops: (input: {
        userId: string;
        routePlanId: string;
      }) => Promise<OptimizedRouteResult | null>;
    },
  ) => Promise<Response>;
  handleDeleteRoutePlan: (
    routePlanId: string,
    deps: {
      getAuthenticatedUser: () => Promise<{ id: string } | null>;
      deleteRoutePlan: (input: {
        userId: string;
        routePlanId: string;
      }) => Promise<{ id: string }>;
    },
  ) => Promise<Response>;
}

let collectionHandlers: HistoryCollectionHandlers;
let detailHandlers: HistoryDetailHandlers;

function setupEnvironment(): void {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  process.env.DATABASE_URL = "postgresql://localhost";
  process.env.DIRECT_URL = "postgresql://localhost";
  process.env.OSRM_BASE_URL = "http://localhost:5000";
  process.env.NOMINATIM_BASE_URL = "http://localhost:8080";
}

const userA = { id: "user-a" };

const planSummaryA: RoutePlanSummary = {
  routePlanId: "route-plan-a",
  createdAt: "2026-07-01T00:00:00.000Z",
  startLabel: "Toko Awal",
  startAddress: "Jl. Awal No.1",
  endLabel: "Toko Akhir",
  endAddress: "Jl. Akhir No.1",
  totalDistanceMeters: 2200,
  totalDurationSeconds: 270,
  estimatedFuelLiters: 0.049,
  estimatedFuelCost: 490,
};

const planDetailA: OptimizedRouteResult = {
  routePlanId: "route-plan-a",
  orderedStops: [
    {
      id: "stop-start",
      orderIndex: 0,
      stopType: "start",
      customerId: null,
      nameSnapshot: "Toko Awal",
      addressSnapshot: "Jl. Awal No.1",
      latitude: -6.2,
      longitude: 106.8,
      segmentDistanceMeters: null,
      segmentDurationSeconds: null,
    },
    {
      id: "stop-c1",
      orderIndex: 1,
      stopType: "customer",
      customerId: "c1",
      nameSnapshot: "Budi",
      addressSnapshot: "Jl. Mawar No.5",
      latitude: -6.21,
      longitude: 106.81,
      segmentDistanceMeters: 1000,
      segmentDurationSeconds: 120,
    },
    {
      id: "stop-end",
      orderIndex: 2,
      stopType: "end",
      customerId: null,
      nameSnapshot: "Toko Akhir",
      addressSnapshot: "Jl. Akhir No.1",
      latitude: -6.22,
      longitude: 106.82,
      segmentDistanceMeters: 1200,
      segmentDurationSeconds: 150,
    },
  ],
  estimate: {
    totalDistanceMeters: 2200,
    totalDurationSeconds: 270,
    estimatedFuelLiters: 0.049,
    estimatedFuelCost: 490,
  },
  googleMapsSegments: [],
  createdAt: "2026-07-01T00:00:00.000Z",
};

before(async () => {
  setupEnvironment();
  const collectionModule = await import("../../app/api/routes/history/route");
  const detailModule = await import(
    "../../app/api/routes/history/[routePlanId]/route"
  );

  collectionHandlers = {
    handleGetRouteHistory: collectionModule.handleGetRouteHistory,
  };

  detailHandlers = {
    handleGetRoutePlanDetail: detailModule.handleGetRoutePlanDetail,
    handleDeleteRoutePlan: detailModule.handleDeleteRoutePlan,
  };
});

describe("GET /api/routes/history", () => {
  it("returns route history summaries scoped to authenticated user", async () => {
    const listRoutePlans = async (userId: string) => {
      assert.strictEqual(userId, userA.id);
      return [planSummaryA];
    };

    const response = await collectionHandlers.handleGetRouteHistory({
      getAuthenticatedUser: async () => userA,
      listRoutePlans,
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: RoutePlanSummary[] };
    assert.strictEqual(body.data.length, 1);
    assert.strictEqual(body.data[0]?.routePlanId, planSummaryA.routePlanId);
  });

  it("returns 401 when not authenticated", async () => {
    const response = await collectionHandlers.handleGetRouteHistory({
      getAuthenticatedUser: async () => null,
      listRoutePlans: async () => [],
    });

    assert.strictEqual(response.status, 401);
  });

  it("returns empty array when user has no history", async () => {
    const response = await collectionHandlers.handleGetRouteHistory({
      getAuthenticatedUser: async () => userA,
      listRoutePlans: async () => [],
    });

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: RoutePlanSummary[] };
    assert.deepStrictEqual(body.data, []);
  });
});

describe("GET /api/routes/history/{routePlanId}", () => {
  it("returns owned route plan detail with stop snapshots", async () => {
    const getRoutePlanWithStops = async (input: {
      userId: string;
      routePlanId: string;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.routePlanId, planDetailA.routePlanId);
      return planDetailA;
    };

    const response = await detailHandlers.handleGetRoutePlanDetail(
      planDetailA.routePlanId,
      {
        getAuthenticatedUser: async () => userA,
        getRoutePlanWithStops,
      },
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: OptimizedRouteResult };
    assert.strictEqual(body.data.routePlanId, planDetailA.routePlanId);
    assert.strictEqual(body.data.orderedStops.length, 3);
    assert.strictEqual(body.data.orderedStops[1]?.nameSnapshot, "Budi");
  });

  it("returns 401 when not authenticated", async () => {
    const response = await detailHandlers.handleGetRoutePlanDetail(
      planDetailA.routePlanId,
      {
        getAuthenticatedUser: async () => null,
        getRoutePlanWithStops: async () => planDetailA,
      },
    );

    assert.strictEqual(response.status, 401);
  });

  it("returns 404 for route plan owned by another user", async () => {
    const getRoutePlanWithStops = async (input: {
      userId: string;
      routePlanId: string;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.routePlanId, "route-plan-b");
      return null;
    };

    const response = await detailHandlers.handleGetRoutePlanDetail(
      "route-plan-b",
      {
        getAuthenticatedUser: async () => userA,
        getRoutePlanWithStops,
      },
    );

    assert.strictEqual(response.status, 404);
  });
});

describe("DELETE /api/routes/history/{routePlanId}", () => {
  it("deletes owned route plan and snapshots", async () => {
    const deleteRoutePlan = async (input: {
      userId: string;
      routePlanId: string;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      assert.strictEqual(input.routePlanId, planDetailA.routePlanId);
      return { id: input.routePlanId };
    };

    const response = await detailHandlers.handleDeleteRoutePlan(
      planDetailA.routePlanId,
      {
        getAuthenticatedUser: async () => userA,
        deleteRoutePlan,
      },
    );

    assert.strictEqual(response.status, 200);
    const body = (await response.json()) as { data: { id: string } };
    assert.strictEqual(body.data.id, planDetailA.routePlanId);
  });

  it("returns 401 when not authenticated", async () => {
    const response = await detailHandlers.handleDeleteRoutePlan(
      planDetailA.routePlanId,
      {
        getAuthenticatedUser: async () => null,
        deleteRoutePlan: async () => ({ id: planDetailA.routePlanId }),
      },
    );

    assert.strictEqual(response.status, 401);
  });

  it("returns 404 when deleting another user's route plan", async () => {
    const deleteRoutePlan = async (input: {
      userId: string;
      routePlanId: string;
    }) => {
      assert.strictEqual(input.userId, userA.id);
      throw new RoutePlanNotFoundError();
    };

    const response = await detailHandlers.handleDeleteRoutePlan(
      "route-plan-b",
      {
        getAuthenticatedUser: async () => userA,
        deleteRoutePlan,
      },
    );

    assert.strictEqual(response.status, 404);
  });

  it("does not expose cross-user history detail", async () => {
    const getRoutePlanWithStops = async (input: {
      userId: string;
      routePlanId: string;
    }) => {
      // Simulate that userB's plan is not accessible to userA
      if (input.userId === userA.id && input.routePlanId === "route-plan-b") {
        return null;
      }
      return planDetailA;
    };

    const response = await detailHandlers.handleGetRoutePlanDetail(
      "route-plan-b",
      {
        getAuthenticatedUser: async () => userA,
        getRoutePlanWithStops,
      },
    );

    assert.strictEqual(response.status, 404);
  });
});
