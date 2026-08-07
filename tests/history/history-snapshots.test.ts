import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { createDefaultGuestEnvelope } from "@/lib/guest/types";
import { readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import {
  addGuestHistoryEntry,
  getGuestHistoryEntry,
  renderStopsFromSnapshot,
} from "@/lib/guest/history";
import type { GuestEnvelope } from "@/lib/guest/types";
import type { OptimizedRouteResult } from "@/types/domain";

// ---------------------------------------------------------------------------
// Mock localStorage
// ---------------------------------------------------------------------------

const fakeStore = new Map<string, string>();
let storageAccessible = true;

const mockLocalStorage: Storage = {
  get length() {
    return fakeStore.size;
  },
  key(index: number): string | null {
    return [...fakeStore.keys()][index] ?? null;
  },
  getItem(key: string): string | null {
    if (!storageAccessible) throw new Error("Storage not available");
    return fakeStore.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    if (!storageAccessible) throw new Error("Storage not available");
    fakeStore.set(key, value);
  },
  removeItem(key: string): void {
    if (!storageAccessible) throw new Error("Storage not available");
    fakeStore.delete(key);
  },
  clear(): void {
    fakeStore.clear();
  },
};

beforeEach(() => {
  fakeStore.clear();
  storageAccessible = true;
  Object.defineProperty(globalThis, "localStorage", {
    value: mockLocalStorage,
    writable: true,
    configurable: true,
  });
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createKnownEnvelope(overrides: Partial<GuestEnvelope> = {}): GuestEnvelope {
  return {
    ...createDefaultGuestEnvelope(new Date("2026-07-01T00:00:00.000Z")),
    guestId: "guest_test_fixed_id",
    ...overrides,
  };
}

function createRouteResult(overrides: Partial<OptimizedRouteResult> = {}): OptimizedRouteResult {
  return {
    routePlanId: "route-plan-1",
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
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Guest history — snapshot preservation", () => {
  it("should store one latest entry per route plan and move it to the front", () => {
    writeGuestEnvelope(createKnownEnvelope());
    const first = createRouteResult({ createdAt: "2026-07-01T00:00:00.000Z" });
    const other = createRouteResult({
      routePlanId: "route-plan-2",
      createdAt: "2026-07-02T00:00:00.000Z",
    });
    const latest = createRouteResult({ createdAt: "2026-07-03T00:00:00.000Z" });

    addGuestHistoryEntry(first);
    addGuestHistoryEntry(other);
    addGuestHistoryEntry(latest);

    assert.deepEqual(readGuestEnvelope().envelope.history, [latest, other]);
  });

  it("should retain original customer snapshot after guest customer is edited", () => {
    const envelope = createKnownEnvelope({
      customers: [
        {
          id: "c1",
          name: "Budi",
          address: "Jl. Mawar No.5",
          latitude: -6.21,
          longitude: 106.81,
          createdAt: "2026-07-01T00:00:00.000Z",
          updatedAt: "2026-07-01T00:00:00.000Z",
        },
      ],
    });
    writeGuestEnvelope(envelope);

    const result = createRouteResult();
    addGuestHistoryEntry(result);

    // Simulate customer edit: update the customer in the envelope
    const afterAdd = readGuestEnvelope();
    const updatedCustomers = afterAdd.envelope.customers.map((c) =>
      c.id === "c1"
        ? { ...c, name: "Budi Updated", address: "Jl. Baru No.1" }
        : c,
    );
    writeGuestEnvelope({ ...afterAdd.envelope, customers: updatedCustomers });

    // History detail should still show the original snapshot
    const entry = getGuestHistoryEntry(result.routePlanId);
    assert.ok(entry);
    const customerStop = entry.orderedStops.find((s) => s.stopType === "customer");
    assert.ok(customerStop);
    assert.equal(customerStop.nameSnapshot, "Budi");
    assert.equal(customerStop.addressSnapshot, "Jl. Mawar No.5");
    assert.equal(customerStop.customerId, "c1");
  });

  it("should retain original customer snapshot after guest customer is deleted", () => {
    const envelope = createKnownEnvelope({
      customers: [
        {
          id: "c1",
          name: "Budi",
          address: "Jl. Mawar No.5",
          latitude: -6.21,
          longitude: 106.81,
          createdAt: "2026-07-01T00:00:00.000Z",
          updatedAt: "2026-07-01T00:00:00.000Z",
        },
      ],
    });
    writeGuestEnvelope(envelope);

    const result = createRouteResult();
    addGuestHistoryEntry(result);

    // Simulate customer deletion
    const afterAdd = readGuestEnvelope();
    writeGuestEnvelope({
      ...afterAdd.envelope,
      customers: afterAdd.envelope.customers.filter((c) => c.id !== "c1"),
    });

    const entry = getGuestHistoryEntry(result.routePlanId);
    assert.ok(entry);
    const customerStop = entry.orderedStops.find((s) => s.stopType === "customer");
    assert.ok(customerStop);
    assert.equal(customerStop.nameSnapshot, "Budi");
    assert.equal(customerStop.addressSnapshot, "Jl. Mawar No.5");
    // customerId may reference a deleted customer but is not required for display
    assert.equal(customerStop.customerId, "c1");
  });

  it("should render stops from snapshots without falling back to current customers", () => {
    const envelope = createKnownEnvelope();
    writeGuestEnvelope(envelope);

    const result = createRouteResult();
    addGuestHistoryEntry(result);

    const rendered = renderStopsFromSnapshot(result);
    assert.equal(rendered.length, 3);
    assert.equal(rendered[0]?.nameSnapshot, "Toko Awal");
    assert.equal(rendered[1]?.nameSnapshot, "Budi");
    assert.equal(rendered[2]?.nameSnapshot, "Toko Akhir");
  });
});

describe("Account history — snapshot preservation via API contract", () => {
  it("should expose snapshot fields as the authoritative history detail", async () => {
    const result = createRouteResult();
    const getRoutePlanWithStops = async () => result;

    const { handleGetRoutePlanDetail } = await import(
      "../../app/api/routes/history/[routePlanId]/route"
    );

    const response = await handleGetRoutePlanDetail("route-plan-1", {
      getAuthenticatedUser: async () => ({ id: "user-a" }),
      getRoutePlanWithStops,
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { data: OptimizedRouteResult };
    const customerStop = body.data.orderedStops.find(
      (s) => s.stopType === "customer",
    );
    assert.ok(customerStop);
    assert.equal(customerStop.nameSnapshot, "Budi");
    assert.equal(customerStop.addressSnapshot, "Jl. Mawar No.5");
    assert.equal(customerStop.customerId, "c1");
  });

  it("should still render history detail when customerId references a deleted customer", async () => {
    const result = createRouteResult({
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
          id: "stop-deleted",
          orderIndex: 1,
          stopType: "customer",
          customerId: "deleted-customer-id",
          nameSnapshot: "Pelanggan Lama",
          addressSnapshot: "Jl. Lama No.1",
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
    });

    const { handleGetRoutePlanDetail } = await import(
      "../../app/api/routes/history/[routePlanId]/route"
    );

    const response = await handleGetRoutePlanDetail("route-plan-deleted", {
      getAuthenticatedUser: async () => ({ id: "user-a" }),
      getRoutePlanWithStops: async () => result,
    });

    assert.equal(response.status, 200);
    const body = (await response.json()) as { data: OptimizedRouteResult };
    const customerStop = body.data.orderedStops.find(
      (s) => s.stopType === "customer",
    );
    assert.ok(customerStop);
    assert.equal(customerStop.nameSnapshot, "Pelanggan Lama");
    assert.equal(customerStop.addressSnapshot, "Jl. Lama No.1");
    assert.equal(customerStop.customerId, "deleted-customer-id");
  });
});
