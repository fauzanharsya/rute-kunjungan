import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  GUEST_STORAGE_KEY,
  MODE_STORAGE_KEY,
  GUEST_STORAGE_VERSION,
  createDefaultGuestEnvelope,
  defaultGuestVehicleFuelSettings,
} from "@/lib/guest/types";

import {
  readGuestEnvelope,
  writeGuestEnvelope,
  clearGuestEnvelope,
  readGuestMode,
  writeGuestMode,
  GuestStorageError,
} from "@/lib/guest/store";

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
// Helper
// ---------------------------------------------------------------------------

function createKnownEnvelope(overrides: Partial<GuestEnvelope> = {}): GuestEnvelope {
  return {
    ...createDefaultGuestEnvelope(new Date("2026-07-01T00:00:00.000Z")),
    guestId: "guest_test_fixed_id",
    ...overrides,
  };
}

function createRouteResult(routePlanId: string, createdAt: string): OptimizedRouteResult {
  return {
    routePlanId,
    orderedStops: [],
    estimate: {
      totalDistanceMeters: 0,
      totalDurationSeconds: 0,
      estimatedFuelLiters: 0,
      estimatedFuelCost: 0,
    },
    googleMapsSegments: [],
    createdAt,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Guest Store — create / read / write", () => {
  it("should return a fresh default envelope when no key exists", () => {
    const result = readGuestEnvelope();

    assert.equal(result.isNew, true);
    assert.equal(result.versionMismatch, undefined);
    assert.ok(result.envelope.guestId.startsWith("guest_"));
    assert.equal(result.envelope.version, GUEST_STORAGE_VERSION);
    assert.equal(result.envelope.customers.length, 0);
    assert.equal(result.envelope.savedAddresses.length, 0);
    assert.equal(result.envelope.history.length, 0);
    assert.equal(result.envelope.activeRouteDraft, null);
  });

  it("should read back what was written", () => {
    const envelope = createKnownEnvelope({
      customers: [
        {
          id: "c1",
          name: "Test Customer",
          address: "Jl. Test No.1",
          latitude: -6.2,
          longitude: 106.8,
          createdAt: "2026-07-01T00:00:00.000Z",
          updatedAt: "2026-07-01T00:00:00.000Z",
        },
      ],
    });

    writeGuestEnvelope(envelope);
    const result = readGuestEnvelope();

    assert.equal(result.isNew, false);
    assert.equal(result.versionMismatch, undefined);
    assert.equal(result.envelope.guestId, "guest_test_fixed_id");
    assert.equal(result.envelope.customers.length, 1);
    assert.equal(result.envelope.customers[0]?.name, "Test Customer");
  });

  it("should update updatedAt on every write", () => {
    const envelope = createKnownEnvelope();
    const originalUpdatedAt = envelope.updatedAt;

    writeGuestEnvelope(envelope);
    const result = readGuestEnvelope();

    // The stored envelope's updatedAt should differ from the original
    assert.notEqual(result.envelope.updatedAt, originalUpdatedAt);
    // updatedAt should be a valid ISO string
    assert.ok(
      !Number.isNaN(Date.parse(result.envelope.updatedAt)),
      "updatedAt must be a valid ISO date",
    );
  });

  it("should clear the envelope and return a fresh one on next read", () => {
    const envelope = createKnownEnvelope({
      customers: [
        {
          id: "c1",
          name: "To Be Cleared",
          address: "Jl. Clear No.1",
          latitude: -6.2,
          longitude: 106.8,
          createdAt: "2026-07-01T00:00:00.000Z",
          updatedAt: "2026-07-01T00:00:00.000Z",
        },
      ],
    });
    writeGuestEnvelope(envelope);

    clearGuestEnvelope();
    const result = readGuestEnvelope();

    assert.equal(result.isNew, true);
    assert.equal(result.envelope.customers.length, 0);
  });
});

describe("Guest Store — unknown version", () => {
  it("should return versionMismatch when stored version differs", () => {
    const oldEnvelope = createKnownEnvelope({ version: 0 });
    writeGuestEnvelope(oldEnvelope);

    const result = readGuestEnvelope();

    assert.equal(result.isNew, false);
    assert.ok(result.versionMismatch);
    assert.equal(result.versionMismatch?.storedVersion, 0);
    assert.equal(result.versionMismatch?.latestVersion, GUEST_STORAGE_VERSION);
    // preserved the stored data even though version is unknown
    assert.equal(result.envelope.version, 0);
    assert.equal(result.envelope.guestId, "guest_test_fixed_id");
  });

  it("should preserve data with a future version number", () => {
    const futureEnvelope = createKnownEnvelope({
      version: 99,
      customers: [
        {
          id: "c_future",
          name: "Future Customer",
          address: "Jl. Masa Depan No.1",
          latitude: -6.2,
          longitude: 106.8,
          createdAt: "2026-07-01T00:00:00.000Z",
          updatedAt: "2026-07-01T00:00:00.000Z",
        },
      ],
    });
    writeGuestEnvelope(futureEnvelope);

    const result = readGuestEnvelope();

    assert.equal(result.isNew, false);
    assert.ok(result.versionMismatch);
    assert.equal(result.versionMismatch?.storedVersion, 99);
    assert.equal(result.envelope.customers.length, 1);
    assert.equal(result.envelope.customers[0]?.name, "Future Customer");
  });
});

describe("Guest Store — failed storage access", () => {
  it("should throw GuestStorageError when localStorage is unavailable", () => {
    delete (globalThis as Record<string, unknown>).localStorage;

    assert.throws(
      () => readGuestEnvelope(),
      (err: unknown) =>
        err instanceof GuestStorageError && err.recoverable === false,
    );
  });

  it("should throw GuestStorageError when setItem fails", () => {
    storageAccessible = false;

    const envelope = createKnownEnvelope();

    assert.throws(
      () => writeGuestEnvelope(envelope),
      (err: unknown) => err instanceof GuestStorageError,
    );
  });

  it("should throw GuestStorageError when getItem fails", () => {
    storageAccessible = false;

    assert.throws(
      () => readGuestMode(),
      (err: unknown) => err instanceof GuestStorageError,
    );
  });
});

describe("Guest Store — mode key", () => {
  it("should return null when no mode is stored", () => {
    const mode = readGuestMode();
    assert.equal(mode, null);
  });

  it("should read back the written mode", () => {
    writeGuestMode("guest");
    assert.equal(readGuestMode(), "guest");

    writeGuestMode("account");
    assert.equal(readGuestMode(), "account");
  });

  it("should return null for invalid mode values", () => {
    fakeStore.set(MODE_STORAGE_KEY, "invalid_mode");

    const mode = readGuestMode();
    assert.equal(mode, null);
  });
});

describe("Guest Store — edge cases", () => {
  it("should deduplicate current-version legacy history without writing on read", () => {
    const first = createRouteResult("route-plan-1", "2026-07-01T00:00:00.000Z");
    const duplicate = createRouteResult("route-plan-1", "2026-07-02T00:00:00.000Z");
    const second = createRouteResult("route-plan-2", "2026-07-03T00:00:00.000Z");
    const raw = JSON.stringify(
      createKnownEnvelope({ history: [first, duplicate, second] }),
    );
    fakeStore.set(GUEST_STORAGE_KEY, raw);

    const result = readGuestEnvelope();

    assert.deepEqual(result.envelope.history, [first, second]);
    assert.equal(fakeStore.get(GUEST_STORAGE_KEY), raw);
  });

  it("should handle JSON parse failure gracefully", () => {
    fakeStore.set(GUEST_STORAGE_KEY, "not-valid-json");

    assert.throws(
      () => readGuestEnvelope(),
      (err: unknown) =>
        err instanceof GuestStorageError && err.recoverable === true,
    );
  });

  it("should handle empty customers array correctly", () => {
    const envelope = createKnownEnvelope();
    writeGuestEnvelope(envelope);
    const result = readGuestEnvelope();

    assert.equal(result.envelope.customers.length, 0);
  });

  it("should preserve default vehicle fuel settings", () => {
    const result = readGuestEnvelope();

    assert.equal(
      result.envelope.vehicleFuelSettings.fuelConsumptionKmPerLiter,
      defaultGuestVehicleFuelSettings.fuelConsumptionKmPerLiter,
    );
    assert.equal(
      result.envelope.vehicleFuelSettings.fuelPricePerLiter,
      defaultGuestVehicleFuelSettings.fuelPricePerLiter,
    );
    assert.equal(
      result.envelope.vehicleFuelSettings.fuelType,
      defaultGuestVehicleFuelSettings.fuelType,
    );
  });
});
