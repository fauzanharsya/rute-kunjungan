import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  isValidLocationPoint,
  resolveEffectiveEndPoint,
  selectStartPoint,
  setDraftCurrentStep,
} from "@/lib/routes/location-selection";
import type { LocationPoint, RoutePlanDraft } from "@/types/domain";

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

function createDraft(): RoutePlanDraft {
  return {
    id: "draft-1",
    currentStep: "start",
    startPoint: null,
    selectedCustomerIds: [],
    endPoint: null,
    endPointMode: "same_as_start",
    updatedAt: "2026-08-22T00:00:00.000Z",
  };
}

describe("route location selection state", () => {
  it("persists the exact start selection without implicitly advancing its step", () => {
    const selected = selectStartPoint(
      createDraft(),
      startPoint,
      "2026-08-22T01:00:00.000Z",
    );

    assert.equal(selected.currentStep, "start");
    assert.strictEqual(selected.startPoint, startPoint);
    assert.deepEqual(selected.startPoint, startPoint);
    assert.equal(selected.updatedAt, "2026-08-22T01:00:00.000Z");
  });

  it("keeps selection and step advancement as independent operations", () => {
    const selected = selectStartPoint(
      createDraft(),
      startPoint,
      "2026-08-22T01:00:00.000Z",
    );
    const advanced = setDraftCurrentStep(
      selected,
      "customers",
      "2026-08-22T02:00:00.000Z",
    );

    assert.equal(advanced.currentStep, "customers");
    assert.strictEqual(advanced.startPoint, startPoint);
  });

  it("preserves a later draft step while replacing the start selection", () => {
    const draft = {
      ...createDraft(),
      currentStep: "confirm" as const,
      startPoint: endPoint,
    };
    const selected = selectStartPoint(
      draft,
      startPoint,
      "2026-08-22T01:00:00.000Z",
    );

    assert.equal(selected.currentStep, "confirm");
    assert.strictEqual(selected.startPoint, startPoint);
  });

  it("uses start point and ignores a stale different endpoint in same-as-start mode", () => {
    assert.strictEqual(
      resolveEffectiveEndPoint(startPoint, endPoint, "same_as_start"),
      startPoint,
    );
    assert.strictEqual(
      resolveEffectiveEndPoint(startPoint, endPoint, "different_location"),
      endPoint,
    );
  });

  it("rejects non-finite and out-of-range location data at the selection boundary", () => {
    const invalidPoint = { ...startPoint, latitude: Number.NaN };
    const outOfRangePoint = { ...startPoint, longitude: 181 };
    const draft = createDraft();

    assert.equal(isValidLocationPoint(invalidPoint), false);
    assert.equal(isValidLocationPoint(outOfRangePoint), false);
    assert.strictEqual(
      selectStartPoint(draft, invalidPoint, "2026-08-22T01:00:00.000Z"),
      draft,
    );
    assert.equal(
      resolveEffectiveEndPoint(invalidPoint, endPoint, "same_as_start"),
      null,
    );
    assert.equal(
      resolveEffectiveEndPoint(startPoint, outOfRangePoint, "different_location"),
      null,
    );
  });

  it("rejects blank labels and addresses", () => {
    assert.equal(isValidLocationPoint({ ...startPoint, label: "" }), false);
    assert.equal(isValidLocationPoint({ ...startPoint, label: "   " }), false);
    assert.equal(isValidLocationPoint({ ...startPoint, address: "" }), false);
    assert.equal(isValidLocationPoint({ ...startPoint, address: "   " }), false);
  });

  it("rejects missing, unknown, and passive-preview sources", () => {
    const passivePreview = {
      label: "Lokasi saat ini",
      address: "GPS preview",
      latitude: -6.2087634,
      longitude: 106.8455992,
    };

    assert.equal(isValidLocationPoint({ ...startPoint, source: undefined }), false);
    assert.equal(isValidLocationPoint({ ...startPoint, source: "preview" }), false);
    assert.equal(isValidLocationPoint(passivePreview), false);
  });
});
