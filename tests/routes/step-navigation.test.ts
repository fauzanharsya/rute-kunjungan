import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  advanceRouteDraftStep,
  getEnabledRouteSteps,
  getRouteDraftInputKey,
  getRouteStepAccess,
  isRouteDraftTerminal,
  markRouteDraftResultReady,
  normalizeRouteDraft,
  visitRouteDraftStep,
  type EditableRouteStep,
  type RouteStepContext,
} from "@/lib/routes/step-navigation";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import { MAX_OPTIMIZE_CUSTOMERS } from "@/lib/routes/optimize-contract";
import type { LocationPoint, RoutePlanDraft } from "@/types/domain";

const date = "2026-10-03T00:00:00.000Z";
const point: LocationPoint = { label: "Kantor", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" };
const other: LocationPoint = { ...point, label: "Akhir", latitude: -6.3 };
const context: RouteStepContext = { identityReady: true, customersReady: true, validCustomerIds: ["c1", "c2"], settingsReady: true, settingsValid: true };
const editable: readonly EditableRouteStep[] = ["start", "customers", "end", "confirm"];

function draft(overrides: Partial<RoutePlanDraft> = {}): RoutePlanDraft {
  return { id: "draft-1", currentStep: "start", maxReachedStep: 1, startPoint: point, selectedCustomerIds: ["c1", "c2"], endPoint: null, endPointMode: "same_as_start", updatedAt: date, ...overrides };
}

describe("pure route step policy", () => {
  it("allows step 1 with empty inputs but never unlocks future steps from filled inputs", () => {
    assert.equal(getRouteStepAccess(draft({ startPoint: null, selectedCustomerIds: [] }), "start", context).status, "allowed");
    assert.deepEqual(getEnabledRouteSteps(draft(), context), [1]);
    for (const target of ["customers", "end", "confirm"] as const) assert.equal(getRouteStepAccess(draft(), target, context).status, "blocked");
    assert.equal(getRouteStepAccess(draft(), "result" as EditableRouteStep, context).status, "blocked");
  });

  it("reached 3 → back 1 keeps valid steps 2/3 visitable and locks unreached 4/5", () => {
    const reached = draft({ currentStep: "end", maxReachedStep: 3 });
    const back = visitRouteDraftStep(reached, "start", context, date)!;
    assert.equal(back.currentStep, "start");
    assert.equal(back.maxReachedStep, 3);
    assert.deepEqual(getEnabledRouteSteps(back, context), [1, 2, 3]);
    for (const target of ["customers", "end"] as const) {
      const visited = visitRouteDraftStep(back, target, context, date)!;
      assert.equal(visited.currentStep, target);
      assert.equal(visited.maxReachedStep, 3);
    }
    assert.equal(visitRouteDraftStep(back, "confirm", context, date), null);
    assert.equal(visitRouteDraftStep(back, "result" as EditableRouteStep, context, date), null);
  });

  it("only explicit advance to the next editable ordinal raises reached progress", () => {
    const initial = draft();
    assert.equal(visitRouteDraftStep(initial, "customers", context, date), null);
    assert.equal(advanceRouteDraftStep(initial, "start", context, date), null);
    assert.equal(advanceRouteDraftStep(initial, "end", context, date), null);
    assert.equal(advanceRouteDraftStep(initial, "confirm", context, date), null);
    const second = advanceRouteDraftStep(initial, "customers", context, date)!;
    const third = advanceRouteDraftStep(second, "end", context, date)!;
    const fourth = advanceRouteDraftStep(third, "confirm", context, date)!;
    assert.equal(second.maxReachedStep, 2);
    assert.equal(third.maxReachedStep, 3);
    assert.equal(fourth.maxReachedStep, 4);
    assert.equal(advanceRouteDraftStep(fourth, "result" as EditableRouteStep, context, date), null);
    assert.equal(initial.maxReachedStep, 1);
  });

  it("legacy current step 3 with complete inputs normalizes to 3, never 4", () => {
    const legacy = draft({ currentStep: "end" });
    delete legacy.maxReachedStep;
    assert.equal(normalizeRouteDraft(legacy).maxReachedStep, 3);
    assert.deepEqual(getEnabledRouteSteps(legacy, context), [1, 2, 3]);
    assert.equal(getRouteStepAccess(legacy, "confirm", context).status, "blocked");
  });

  it("unknown legacy current step falls back to 1; invalid max values use only current metadata", () => {
    const unknown = { ...draft(), currentStep: "unknown", maxReachedStep: undefined } as unknown as RoutePlanDraft;
    assert.equal(normalizeRouteDraft(unknown).currentStep, "start");
    assert.equal(normalizeRouteDraft(unknown).maxReachedStep, 1);
    for (const value of [0, 6, NaN, Infinity, "4"]) {
      const malformed = { ...draft(), currentStep: "end", maxReachedStep: value } as unknown as RoutePlanDraft;
      assert.equal(normalizeRouteDraft(malformed).maxReachedStep, 3);
    }
  });

  it("explicit highest progress survives edits that invalidate target prerequisites", () => {
    const changed = draft({ currentStep: "start", maxReachedStep: 4, startPoint: null, selectedCustomerIds: [] });
    assert.equal(normalizeRouteDraft(changed).maxReachedStep, 4);
    assert.deepEqual(getEnabledRouteSteps(changed, context), [1]);
    const blocked = getRouteStepAccess(changed, "confirm", context);
    assert.equal(blocked.status, "blocked");
    assert.equal(blocked.fallbackStep, "start");
  });

  it("owner readiness and busy state keep every navigation action pending", () => {
    const active = draft({ currentStep: "end", maxReachedStep: 4 });
    for (const pending of [{ ...context, identityReady: false }, { ...context, busy: true }]) {
      assert.deepEqual(getEnabledRouteSteps(active, pending), []);
      for (const target of editable) assert.equal(getRouteStepAccess(active, target, pending).status, "pending");
      assert.equal(advanceRouteDraftStep(active, "confirm", pending, date), null);
    }
    assert.equal(getRouteStepAccess(null, "start", { ...context, identityReady: false }).status, "pending");
    assert.equal(getRouteStepAccess(null, "start", context).status, "blocked");
  });

  it("customer and settings readiness is pending, not an invalid-data redirect", () => {
    const active = draft({ currentStep: "end", maxReachedStep: 4 });
    const customersPending = { ...context, customersReady: false, validCustomerIds: [] };
    assert.equal(getRouteStepAccess(active, "end", customersPending).status, "pending");
    assert.equal(getRouteStepAccess(active, "confirm", customersPending).status, "pending");
    assert.deepEqual(getEnabledRouteSteps(active, customersPending), [1, 2]);
    const settingsPending = { ...context, settingsReady: false, settingsValid: false };
    assert.equal(getRouteStepAccess(active, "confirm", settingsPending).status, "pending");
    assert.deepEqual(getEnabledRouteSteps(active, settingsPending), [1, 2, 3]);
    assert.equal(getRouteStepAccess(active, "confirm", { ...context, settingsValid: false }).fallbackStep, "end");
  });

  it("requires nonempty unique present customer IDs, including the existing product limit", () => {
    for (const ids of [[], ["c1", "c1"], ["c1", "deleted"], [""]]) {
      const active = draft({ currentStep: "end", maxReachedStep: 4, selectedCustomerIds: ids });
      assert.equal(getRouteStepAccess(active, "end", context).status, "blocked");
      assert.equal(getRouteStepAccess(active, "end", context).fallbackStep, "customers");
      assert.equal(getRouteStepAccess(active, "confirm", context).status, "blocked");
    }
    const ids = Array.from({ length: MAX_OPTIMIZE_CUSTOMERS + 1 }, (_, index) => `c-${index}`);
    const ready = { ...context, validCustomerIds: ids };
    assert.equal(getRouteStepAccess(draft({ maxReachedStep: 4, selectedCustomerIds: ids }), "end", ready).status, "blocked");
    assert.equal(getRouteStepAccess(draft({ maxReachedStep: 4, selectedCustomerIds: ids.slice(0, MAX_OPTIMIZE_CUSTOMERS) }), "end", ready).status, "allowed");
  });

  it("same-as-start follows the updated start, while a different empty/invalid end cannot fall back to start", () => {
    const active = draft({ currentStep: "end", maxReachedStep: 4, startPoint: other, endPoint: point });
    assert.strictEqual(resolveEffectiveEndPoint(active.startPoint, active.endPoint, active.endPointMode), other);
    assert.equal(getRouteStepAccess(active, "confirm", context).status, "allowed");
    for (const endPoint of [null, { ...point, longitude: 181 }, { ...point, label: "" }]) {
      const invalid = { ...active, endPointMode: "different_location" as const, endPoint };
      const access = getRouteStepAccess(invalid, "confirm", context);
      assert.equal(access.status, "blocked");
      assert.equal(access.fallbackStep, "end");
    }
  });

  it("fallback never recommends an unreached step", () => {
    const active = draft({ selectedCustomerIds: [] });
    assert.equal(getRouteStepAccess(active, "confirm", context).fallbackStep, "start");
  });

  it("terminal current result or highest 5 makes all editable steps readonly", () => {
    for (const terminal of [draft({ currentStep: "result" }), draft({ maxReachedStep: 5 })]) {
      assert.equal(isRouteDraftTerminal(terminal), true);
      assert.deepEqual(getEnabledRouteSteps(terminal, context), []);
      for (const target of editable) {
        assert.equal(getRouteStepAccess(terminal, target, context).status, "blocked");
        assert.equal(visitRouteDraftStep(terminal, target, context, date), null);
        assert.equal(advanceRouteDraftStep(terminal, target, context, date), null);
      }
    }
  });

  it("input identity includes ID and all draft optimization inputs but excludes navigation metadata", () => {
    const initial = draft();
    const key = getRouteDraftInputKey(initial);
    assert.equal(getRouteDraftInputKey({ ...initial, currentStep: "confirm", maxReachedStep: 4, updatedAt: "later" }), key);
    for (const changed of [
      { ...initial, id: "replacement" },
      { ...initial, startPoint: other },
      { ...initial, endPoint: other },
      { ...initial, endPointMode: "different_location" as const },
      { ...initial, selectedCustomerIds: ["c2", "c1"] },
    ]) assert.notEqual(getRouteDraftInputKey(changed), key);
    const reordered = { source: point.source, longitude: point.longitude, latitude: point.latitude, address: point.address, label: point.label };
    assert.equal(getRouteDraftInputKey({ ...initial, startPoint: reordered }), key);
    for (const field of ["label", "address", "latitude", "longitude", "source"] as const) {
      const changed = { ...point, [field]: field === "latitude" || field === "longitude" ? 1 : "changed" };
      assert.notEqual(getRouteDraftInputKey({ ...initial, startPoint: changed as LocationPoint }), key);
    }
  });

  it("explicit successful-result marking requires matching nonterminal inputs and preserves inputs", () => {
    const initial = draft({ currentStep: "confirm", maxReachedStep: 4 });
    const key = getRouteDraftInputKey(initial);
    const complete = markRouteDraftResultReady(initial, key, "later")!;
    assert.equal(complete.currentStep, "result");
    assert.equal(complete.maxReachedStep, 5);
    assert.equal(getRouteDraftInputKey(complete), key);
    assert.equal(markRouteDraftResultReady({ ...initial, startPoint: other }, key, date), null);
    assert.equal(markRouteDraftResultReady(complete, key, date), null);
    assert.equal(initial.currentStep, "confirm");
  });
});
