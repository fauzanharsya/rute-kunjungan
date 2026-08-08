import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { isOptimizedRouteResult } from "@/types/domain";

function createResult(): Record<string, unknown> {
  return {
    routePlanId: "route-plan-1",
    orderedStops: [
      {
        id: "stop-1",
        orderIndex: 0,
        stopType: "start",
        nameSnapshot: "Titik Awal",
        addressSnapshot: "Jl. Awal No. 1",
        latitude: -6.2,
        longitude: 106.8,
        customerId: null,
        segmentDistanceMeters: null,
        segmentDurationSeconds: null,
      },
    ],
    estimate: {
      totalDistanceMeters: 1000,
      totalDurationSeconds: 120,
      estimatedFuelLiters: 0.1,
      estimatedFuelCost: 1000,
    },
    googleMapsSegments: [],
    createdAt: "2026-08-08T00:00:00.000Z",
  };
}

describe("isOptimizedRouteResult", () => {
  it("accepts a valid result with absent or null legacy route geometry", () => {
    assert.equal(isOptimizedRouteResult(createResult()), true);
    assert.equal(
      isOptimizedRouteResult({ ...createResult(), routeGeometry: null }),
      true,
    );
  });

  it("rejects missing or invalid ordered stops", () => {
    const missingStops = createResult();
    delete missingStops.orderedStops;

    assert.equal(isOptimizedRouteResult(missingStops), false);
    assert.equal(
      isOptimizedRouteResult({ ...createResult(), orderedStops: "invalid" }),
      false,
    );
    assert.equal(
      isOptimizedRouteResult({ ...createResult(), orderedStops: [] }),
      false,
    );
  });

  it("rejects invalid nested stop fields", () => {
    const invalidStopType = createResult();
    invalidStopType.orderedStops = [
      { ...(createResult().orderedStops as object[])[0], stopType: "invalid" },
    ];
    const invalidCoordinate = createResult();
    invalidCoordinate.orderedStops = [
      { ...(createResult().orderedStops as object[])[0], latitude: 91 },
    ];
    const invalidOptionalField = createResult();
    invalidOptionalField.orderedStops = [
      {
        ...(createResult().orderedStops as object[])[0],
        segmentDistanceMeters: "1000",
      },
    ];

    assert.equal(isOptimizedRouteResult(invalidStopType), false);
    assert.equal(isOptimizedRouteResult(invalidCoordinate), false);
    assert.equal(isOptimizedRouteResult(invalidOptionalField), false);
  });

  it("accepts valid and rejects invalid route geometry", () => {
    assert.equal(
      isOptimizedRouteResult({
        ...createResult(),
        routeGeometry: {
          type: "LineString",
          coordinates: [
            [106.8, -6.2],
            [106.81, -6.21],
          ],
        },
      }),
      true,
    );
    assert.equal(
      isOptimizedRouteResult({
        ...createResult(),
        routeGeometry: { type: "LineString", coordinates: [[106.8, -6.2]] },
      }),
      false,
    );
  });
});
