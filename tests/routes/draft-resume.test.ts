import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getResumableRouteDraft } from "@/lib/routes/draft-resume";
import type { LocationPoint, RoutePlanDraft } from "@/types/domain";

const point: LocationPoint = { label: "Rumah", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" };

function draft(overrides: Partial<RoutePlanDraft> = {}): RoutePlanDraft {
  return { id: "draft-1", currentStep: "start", maxReachedStep: 1, startPoint: null, selectedCustomerIds: [], endPoint: null, endPointMode: "same_as_start", updatedAt: "2026-10-24T00:00:00.000Z", ...overrides };
}

describe("getResumableRouteDraft", () => {
  it("returns null without a draft", () => {
    assert.equal(getResumableRouteDraft(null), null);
  });

  it("ignores a fresh draft that has no input yet", () => {
    assert.equal(getResumableRouteDraft(draft()), null);
  });

  it("ignores a finished draft", () => {
    assert.equal(getResumableRouteDraft(draft({ currentStep: "result", maxReachedStep: 5, startPoint: point, selectedCustomerIds: ["c1"] })), null);
    assert.equal(getResumableRouteDraft(draft({ currentStep: "confirm", maxReachedStep: 5, startPoint: point, selectedCustomerIds: ["c1"] })), null);
  });

  it("resumes the current step with its number and customer count", () => {
    assert.deepEqual(getResumableRouteDraft(draft({ startPoint: point })), { step: "start", stepNumber: 1, customerCount: 0 });
    assert.deepEqual(
      getResumableRouteDraft(draft({ currentStep: "customers", maxReachedStep: 2, startPoint: point, selectedCustomerIds: ["c1", "c2", "c3"] })),
      { step: "customers", stepNumber: 2, customerCount: 3 },
    );
    assert.deepEqual(
      getResumableRouteDraft(draft({ currentStep: "confirm", maxReachedStep: 4, startPoint: point, selectedCustomerIds: ["c1"] })),
      { step: "confirm", stepNumber: 4, customerCount: 1 },
    );
  });

  it("treats selected customers alone as resumable input", () => {
    assert.deepEqual(getResumableRouteDraft(draft({ selectedCustomerIds: ["c1"] })), { step: "start", stepNumber: 1, customerCount: 1 });
  });
});
