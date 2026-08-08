import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { GUEST_STORAGE_KEY, createDefaultGuestEnvelope } from "@/lib/guest/types";
import {
  GuestStorageError,
  readGuestEnvelope,
  writeGuestEnvelope,
} from "@/lib/guest/store";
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
let writeFailure: "none" | "quota" | "other" = "none";
let maximumGuestHistoryEntries: number | null = null;

function createQuotaExceededError(): Error {
  const error = new Error("Storage quota exceeded");
  error.name = "QuotaExceededError";
  return error;
}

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
    if (key === GUEST_STORAGE_KEY && writeFailure === "quota") {
      throw createQuotaExceededError();
    }
    if (key === GUEST_STORAGE_KEY && writeFailure === "other") {
      throw new Error("Storage write failed");
    }
    if (key === GUEST_STORAGE_KEY && maximumGuestHistoryEntries !== null) {
      const envelope = JSON.parse(value) as GuestEnvelope;
      if (envelope.history.length > maximumGuestHistoryEntries) {
        throw createQuotaExceededError();
      }
    }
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
  writeFailure = "none";
  maximumGuestHistoryEntries = null;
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
  it("should retain the normal history write behavior", () => {
    writeGuestEnvelope(createKnownEnvelope());
    const entry = createRouteResult();

    addGuestHistoryEntry(entry);

    assert.deepEqual(readGuestEnvelope().envelope.history, [entry]);
  });

  it("should remove only the oldest entry when quota retry is needed", () => {
    const oldest = createRouteResult({ routePlanId: "route-plan-oldest" });
    const previous = createRouteResult({ routePlanId: "route-plan-previous" });
    const newest = createRouteResult({ routePlanId: "route-plan-newest" });
    fakeStore.set(
      GUEST_STORAGE_KEY,
      JSON.stringify(createKnownEnvelope({ history: [previous, oldest] })),
    );
    maximumGuestHistoryEntries = 2;

    addGuestHistoryEntry(newest);

    assert.deepEqual(readGuestEnvelope().envelope.history, [newest, previous]);
  });

  it("should propagate non-quota storage errors", () => {
    fakeStore.set(GUEST_STORAGE_KEY, JSON.stringify(createKnownEnvelope()));
    writeFailure = "other";

    assert.throws(
      () => addGuestHistoryEntry(createRouteResult()),
      (err: unknown) =>
        err instanceof GuestStorageError && err.code === "write-failed",
    );
  });

  it("should propagate quota errors when the newest entry cannot fit", () => {
    fakeStore.set(GUEST_STORAGE_KEY, JSON.stringify(createKnownEnvelope()));
    maximumGuestHistoryEntries = 0;

    assert.throws(
      () => addGuestHistoryEntry(createRouteResult()),
      (err: unknown) =>
        err instanceof GuestStorageError && err.code === "quota-exceeded",
    );
  });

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
