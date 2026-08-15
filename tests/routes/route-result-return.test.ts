import assert from "node:assert";
import { describe, it } from "node:test";

import {
  consumeRouteResultReturnSnapshot,
  parseRouteResultReturnSnapshot,
  recalculateRouteFuelEstimate,
  resolveRouteResultReturnTarget,
  ROUTE_RESULT_RETURN_SNAPSHOT_KEY,
  ROUTE_RESULT_RETURN_SNAPSHOT_TTL_MS,
  ROUTE_RESULT_RETURN_TARGET,
  saveRouteResultReturnSnapshot,
} from "@/lib/routes/route-result-return";
import type { OptimizedRouteResult } from "@/types/domain";

class MemoryStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

function createResult(): OptimizedRouteResult {
  return {
    routePlanId: "route-plan-1",
    orderedStops: [
      {
        id: "start",
        orderIndex: 0,
        stopType: "start",
        customerId: null,
        nameSnapshot: "Awal",
        addressSnapshot: "Alamat awal",
        latitude: -6.2,
        longitude: 106.8,
        segmentDistanceMeters: null,
        segmentDurationSeconds: null,
      },
      {
        id: "end",
        orderIndex: 1,
        stopType: "end",
        customerId: null,
        nameSnapshot: "Akhir",
        addressSnapshot: "Alamat akhir",
        latitude: -6.21,
        longitude: 106.81,
        segmentDistanceMeters: 45000,
        segmentDurationSeconds: 3600,
      },
    ],
    estimate: {
      totalDistanceMeters: 45000,
      totalDurationSeconds: 3600,
      estimatedFuelLiters: 1,
      estimatedFuelCost: 10000,
    },
    routeGeometry: {
      type: "LineString",
      coordinates: [
        [106.8, -6.2],
        [106.81, -6.21],
      ],
    },
    googleMapsSegments: [],
    createdAt: "2026-08-09T00:00:00.000Z",
  };
}

describe("route result return target", () => {
  it("allows only the exact route result target", () => {
    assert.strictEqual(
      resolveRouteResultReturnTarget(ROUTE_RESULT_RETURN_TARGET),
      ROUTE_RESULT_RETURN_TARGET,
    );
    assert.strictEqual(resolveRouteResultReturnTarget("/profil"), "/profil");
    assert.strictEqual(
      resolveRouteResultReturnTarget("/rute/hasil?unsafe=true"),
      "/profil",
    );
    assert.strictEqual(
      resolveRouteResultReturnTarget("https://example.com"),
      "/profil",
    );
    assert.strictEqual(resolveRouteResultReturnTarget(null), "/profil");
  });
});

describe("route result return snapshot", () => {
  it("saves and consumes a valid snapshot once", () => {
    const storage = new MemoryStorage();
    const result = createResult();
    const now = 100000;

    const owner = { mode: "account", userId: "account-a" } as const;
    saveRouteResultReturnSnapshot(storage, result, owner, now);

    assert.deepStrictEqual(
      consumeRouteResultReturnSnapshot(storage, now + 1000),
      { owner, result },
    );
    assert.strictEqual(consumeRouteResultReturnSnapshot(storage, now + 1000), null);
  });

  it("deletes malformed snapshots when consumed", () => {
    const storage = new MemoryStorage();
    storage.setItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY, "not-json");

    assert.strictEqual(consumeRouteResultReturnSnapshot(storage), null);
    assert.strictEqual(storage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
    assert.strictEqual(parseRouteResultReturnSnapshot("{}"), null);
  });

  it("deletes expired snapshots when consumed", () => {
    const storage = new MemoryStorage();
    const now = 100000;
    saveRouteResultReturnSnapshot(
      storage,
      createResult(),
      { mode: "guest" },
      now,
    );

    assert.strictEqual(
      consumeRouteResultReturnSnapshot(
        storage,
        now + ROUTE_RESULT_RETURN_SNAPSHOT_TTL_MS + 1,
      ),
      null,
    );
    assert.strictEqual(storage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
  });

  it("rejects a structurally invalid optimized result", () => {
    const storage = new MemoryStorage();
    const raw = JSON.stringify({
      version: 2,
      savedAt: 100000,
      owner: { mode: "account", userId: "account-a" },
      result: { routePlanId: "route-plan-1" },
    });
    storage.setItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY, raw);

    assert.strictEqual(parseRouteResultReturnSnapshot(raw, 100001), null);
    assert.strictEqual(
      consumeRouteResultReturnSnapshot(storage, 100001),
      null,
    );
    assert.strictEqual(storage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY), null);
  });

  it("preserves exact ownership through the settings return snapshot", () => {
    const storage = new MemoryStorage();
    const owner = { mode: "account", userId: "account-a" } as const;
    const result = createResult();
    saveRouteResultReturnSnapshot(storage, result, owner, 100000);

    assert.deepStrictEqual(
      consumeRouteResultReturnSnapshot(storage, 100001),
      { owner, result },
    );
  });

  it("rejects legacy ownerless snapshots", () => {
    const raw = JSON.stringify({
      version: 1,
      savedAt: 100000,
      result: createResult(),
    });
    assert.strictEqual(parseRouteResultReturnSnapshot(raw, 100001), null);
  });
});

describe("route result fuel recalculation", () => {
  it("changes only the derived fuel estimate", () => {
    const result = createResult();
    const recalculated = recalculateRouteFuelEstimate(result, {
      fuelConsumptionKmPerLiter: 15,
      fuelPricePerLiter: 12000,
    });

    assert.notStrictEqual(recalculated, result);
    assert.notStrictEqual(recalculated.estimate, result.estimate);
    assert.strictEqual(recalculated.routePlanId, result.routePlanId);
    assert.strictEqual(recalculated.orderedStops, result.orderedStops);
    assert.strictEqual(recalculated.routeGeometry, result.routeGeometry);
    assert.strictEqual(
      recalculated.googleMapsSegments,
      result.googleMapsSegments,
    );
    assert.strictEqual(recalculated.createdAt, result.createdAt);
    assert.strictEqual(recalculated.estimate.totalDistanceMeters, 45000);
    assert.strictEqual(recalculated.estimate.totalDurationSeconds, 3600);
    assert.strictEqual(recalculated.estimate.estimatedFuelLiters, 3);
    assert.strictEqual(recalculated.estimate.estimatedFuelCost, 36000);
    assert.deepStrictEqual(result.estimate, {
      totalDistanceMeters: 45000,
      totalDurationSeconds: 3600,
      estimatedFuelLiters: 1,
      estimatedFuelCost: 10000,
    });
  });
});
