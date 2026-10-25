import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ROUTE_EDIT_SESSION_KEY,
  clearRouteEditSession,
  createRouteEditSession,
  getActiveRouteEditSession,
  hasRouteDraftInputChanges,
  readRouteEditSession,
  writeRouteEditSession,
} from "@/lib/routes/edit-session";
import type { LocationPoint, RoutePlanDraft } from "@/types/domain";

const point: LocationPoint = { label: "Kantor", address: "Jl. Merdeka", latitude: -6.2, longitude: 106.8, source: "map" };
const other: LocationPoint = { ...point, label: "Gudang", longitude: 107 };

function draft(overrides: Partial<RoutePlanDraft> = {}): RoutePlanDraft {
  return { id: "draft-1", currentStep: "confirm", maxReachedStep: 4, startPoint: point, selectedCustomerIds: ["c1", "c2"], endPoint: null, endPointMode: "same_as_start", updatedAt: "2026-10-25T00:00:00.000Z", ...overrides };
}

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
}

describe("route edit session", () => {
  it("snapshots the draft inputs and detects later changes", () => {
    const session = createRouteEditSession(draft(), "start");
    assert.equal(hasRouteDraftInputChanges(draft(), session), false);
    assert.equal(hasRouteDraftInputChanges(draft({ updatedAt: "2026-10-26T00:00:00.000Z" }), session), false);
    assert.equal(hasRouteDraftInputChanges(draft({ startPoint: other }), session), true);
    assert.equal(hasRouteDraftInputChanges(draft({ selectedCustomerIds: ["c1"] }), session), true);
    assert.equal(hasRouteDraftInputChanges(draft({ endPointMode: "different_location", endPoint: other }), session), true);
  });

  it("does not share the selected customer array with the draft", () => {
    const source = draft();
    const session = createRouteEditSession(source, "customers");
    source.selectedCustomerIds.push("c3");
    assert.deepEqual(session.snapshot.selectedCustomerIds, ["c1", "c2"]);
  });

  it("round-trips through storage and clears", () => {
    const storage = memoryStorage();
    const session = createRouteEditSession(draft(), "end");
    assert.equal(writeRouteEditSession(storage, session), true);
    assert.deepEqual(readRouteEditSession(storage), session);
    clearRouteEditSession(storage);
    assert.equal(readRouteEditSession(storage), null);
  });

  it("ignores malformed or tampered stored sessions", () => {
    const valid = createRouteEditSession(draft(), "start");
    const cases = [
      "not json",
      JSON.stringify(null),
      JSON.stringify({ ...valid, step: "confirm" }),
      JSON.stringify({ ...valid, draftId: "" }),
      JSON.stringify({ ...valid, snapshot: { ...valid.snapshot, startPoint: { latitude: "x" } } }),
      JSON.stringify({ ...valid, snapshot: { ...valid.snapshot, selectedCustomerIds: [1] } }),
      JSON.stringify({ ...valid, snapshot: { ...valid.snapshot, endPointMode: "elsewhere" } }),
    ];
    for (const raw of cases) assert.equal(readRouteEditSession(memoryStorage({ [ROUTE_EDIT_SESSION_KEY]: raw })), null, raw);
  });

  it("treats unavailable storage as no session and reports a failed write", () => {
    const broken = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    assert.equal(readRouteEditSession(broken), null);
    assert.equal(writeRouteEditSession(broken, createRouteEditSession(draft(), "start")), false);
    assert.doesNotThrow(() => clearRouteEditSession(broken));
  });

  it("is only active for the same draft, the same step and a draft still at confirmation", () => {
    const session = createRouteEditSession(draft(), "customers");
    assert.deepEqual(getActiveRouteEditSession(session, draft(), "customers"), session);
    assert.equal(getActiveRouteEditSession(session, draft(), "start"), null);
    assert.equal(getActiveRouteEditSession(session, draft({ id: "draft-2" }), "customers"), null);
    assert.equal(getActiveRouteEditSession(session, draft({ currentStep: "customers" }), "customers"), null);
    assert.equal(getActiveRouteEditSession(session, draft({ maxReachedStep: 3 }), "customers"), null);
    assert.equal(getActiveRouteEditSession(session, null, "customers"), null);
    assert.equal(getActiveRouteEditSession(null, draft(), "customers"), null);
  });
});
