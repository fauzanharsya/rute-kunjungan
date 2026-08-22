import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isStartPointContinueEnabled,
  resolveStartPointMapLocation,
} from "@/components/route/StartPointStep";
import {
  beginGpsRequest,
  beginGpsReverseGeocode,
  createGpsRequestGuard,
  invalidateGpsRequest,
  isGpsRequestCurrent,
} from "@/lib/routes/gps-request-guard";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import type { LocationPoint } from "@/types/domain";

const startPoint: LocationPoint = {
  label: "Kantor Utama",
  address: "Jl. Merdeka No. 10",
  latitude: -6.2087634,
  longitude: 106.8455992,
  source: "saved_address",
};

const endPoint: LocationPoint = {
  label: "Gudang",
  address: "Jl. Sudirman No. 20",
  latitude: -6.21462,
  longitude: 106.82489,
  source: "map",
};

describe("route location UI state", () => {
  it("uses passive GPS only as map preview and never as Continue eligibility", () => {
    const preview = { latitude: -6.2, longitude: 106.8 };

    assert.strictEqual(resolveStartPointMapLocation(null, preview), preview);
    assert.equal(isStartPointContinueEnabled(preview, false), false);
    assert.equal(isStartPointContinueEnabled(null, false), false);
  });

  it("prioritizes the persisted explicit start point and blocks duplicate Continue", () => {
    const preview = { latitude: -6.2, longitude: 106.8 };

    assert.strictEqual(
      resolveStartPointMapLocation(startPoint, preview),
      startPoint,
    );
    assert.equal(isStartPointContinueEnabled(startPoint, false), true);
    assert.equal(isStartPointContinueEnabled(startPoint, true), false);
  });

  it("feeds the effective endpoint to the map and ignores stale endpoint data", () => {
    assert.strictEqual(
      resolveEffectiveEndPoint(startPoint, endPoint, "same_as_start"),
      startPoint,
    );
    assert.strictEqual(
      resolveEffectiveEndPoint(startPoint, endPoint, "different_location"),
      endPoint,
    );
  });

  it("prevents an old GPS completion from committing after a newer selection", () => {
    const guard = createGpsRequestGuard();
    const generation = beginGpsRequest(guard);
    const controller = beginGpsReverseGeocode(
      guard,
      generation,
      "-6.2:106.8",
    );

    assert.ok(controller);
    assert.equal(isGpsRequestCurrent(guard, generation, controller), true);

    invalidateGpsRequest(guard);

    assert.equal(controller.signal.aborted, true);
    assert.equal(isGpsRequestCurrent(guard, generation, controller), false);
  });

  it("allows only the current GPS generation and deduplicates its position", () => {
    const guard = createGpsRequestGuard();
    const oldGeneration = beginGpsRequest(guard);
    const currentGeneration = beginGpsRequest(guard);

    assert.equal(isGpsRequestCurrent(guard, oldGeneration), false);
    assert.equal(isGpsRequestCurrent(guard, currentGeneration), true);

    const controller = beginGpsReverseGeocode(
      guard,
      currentGeneration,
      "-6.2:106.8",
    );

    assert.ok(controller);
    assert.equal(
      beginGpsReverseGeocode(guard, currentGeneration, "-6.2:106.8"),
      null,
    );

    const nextGeneration = beginGpsRequest(guard);

    assert.ok(
      beginGpsReverseGeocode(guard, nextGeneration, "-6.2:106.8"),
    );
  });
});
