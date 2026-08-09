import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  addGuestSavedAddress,
  deleteGuestSavedAddress,
  getGuestSavedAddress,
  GuestSavedAddressError,
  listGuestSavedAddresses,
  updateGuestSavedAddress,
} from "@/lib/guest/addresses";
import { readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import { createDefaultGuestEnvelope } from "@/lib/guest/types";
import type { AddressInput } from "@/lib/validation/domain";
import type { GuestEnvelope } from "@/lib/guest/types";

const values = new Map<string, string>();

const storage: Storage = {
  get length() {
    return values.size;
  },
  clear() {
    values.clear();
  },
  getItem(key) {
    return values.get(key) ?? null;
  },
  key(index) {
    return [...values.keys()][index] ?? null;
  },
  removeItem(key) {
    values.delete(key);
  },
  setItem(key, value) {
    values.set(key, value);
  },
};

const validInput: AddressInput = {
  label: "  Gudang Utama  ",
  category: "  Gudang  ",
  address: "  Jl. Industri No. 1  ",
  latitude: -6.2,
  longitude: 106.8,
};

function createEnvelope(): GuestEnvelope {
  const envelope = createDefaultGuestEnvelope(
    new Date("2026-08-09T00:00:00.000Z"),
  );

  return {
    ...envelope,
    customers: [
      {
        id: "customer-1",
        name: "Gudang Utama",
        address: "Jl. Pelanggan No. 2",
        latitude: -6.21,
        longitude: 106.81,
        createdAt: "2026-08-09T00:00:00.000Z",
        updatedAt: "2026-08-09T00:00:00.000Z",
      },
    ],
    activeRouteDraft: {
      id: "draft-1",
      currentStep: "start",
      startPoint: null,
      selectedCustomerIds: [],
      endPoint: null,
      endPointMode: "same_as_start",
      updatedAt: "2026-08-09T00:00:00.000Z",
    },
    history: [
      {
        routePlanId: "route-1",
        orderedStops: [
          {
            id: "stop-1",
            orderIndex: 0,
            stopType: "start",
            nameSnapshot: "Awal",
            addressSnapshot: "Jl. Awal",
            latitude: -6.2,
            longitude: 106.8,
          },
        ],
        estimate: {
          totalDistanceMeters: 0,
          totalDurationSeconds: 0,
          estimatedFuelLiters: 0,
          estimatedFuelCost: 0,
        },
        googleMapsSegments: [],
        createdAt: "2026-08-09T00:00:00.000Z",
      },
    ],
  };
}

beforeEach(() => {
  values.clear();
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
  });
  writeGuestEnvelope(createEnvelope());
});

afterEach(() => {
  delete (globalThis as Record<string, unknown>).localStorage;
});

describe("guest saved address CRUD", () => {
  it("adds, trims, lists, and gets only saved addresses", () => {
    const created = addGuestSavedAddress(validInput);

    assert.match(created.id, /^addr_/);
    assert.equal(created.label, "Gudang Utama");
    assert.equal(created.category, "Gudang");
    assert.equal(created.address, "Jl. Industri No. 1");
    assert.equal(created.userId, undefined);
    assert.ok(!Number.isNaN(Date.parse(created.createdAt)));
    assert.equal(created.updatedAt, created.createdAt);
    assert.deepEqual(listGuestSavedAddresses(), [created]);
    assert.deepEqual(getGuestSavedAddress(created.id), created);
    assert.throws(
      () => getGuestSavedAddress("customer-1"),
      (error: unknown) =>
        error instanceof GuestSavedAddressError && error.code === "NOT_FOUND",
    );
  });

  it("updates an existing saved address without changing its identity", () => {
    const created = addGuestSavedAddress(validInput);
    const updated = updateGuestSavedAddress(created.id, {
      label: "  Rumah  ",
      category: " Rumah ",
      address: "  Jl. Baru  ",
      latitude: -6.3,
      longitude: 106.9,
    });

    assert.equal(updated.id, created.id);
    assert.equal(updated.createdAt, created.createdAt);
    assert.equal(updated.label, "Rumah");
    assert.equal(updated.category, "Rumah");
    assert.equal(updated.address, "Jl. Baru");
    assert.deepEqual(listGuestSavedAddresses(), [updated]);
  });

  it("deletes and returns only the requested saved address", () => {
    const first = addGuestSavedAddress(validInput);
    const second = addGuestSavedAddress({
      ...validInput,
      label: "Rumah",
      address: "Jl. Rumah",
    });

    assert.deepEqual(deleteGuestSavedAddress(first.id), first);
    assert.deepEqual(listGuestSavedAddresses(), [second]);
  });

  it("never exposes a customer address as a saved address", () => {
    const envelope = readGuestEnvelope().envelope;

    assert.equal(envelope.customers.length, 1);
    assert.equal(envelope.customers[0]?.address, "Jl. Pelanggan No. 2");
    assert.deepEqual(listGuestSavedAddresses(), []);
  });
});

describe("guest saved address validation and errors", () => {
  it("rejects invalid add input without mutation", () => {
    assert.throws(
      () =>
        addGuestSavedAddress({
          ...validInput,
          label: " ",
          latitude: Number.NaN,
        }),
      (error: unknown) =>
        error instanceof GuestSavedAddressError &&
        error.code === "VALIDATION_ERROR" &&
        (error.validationErrors?.length ?? 0) >= 2,
    );
    assert.deepEqual(listGuestSavedAddresses(), []);
  });

  it("rejects invalid update input before mutating the stored address", () => {
    const created = addGuestSavedAddress(validInput);

    assert.throws(
      () =>
        updateGuestSavedAddress(created.id, {
          ...validInput,
          longitude: 181,
        }),
      (error: unknown) =>
        error instanceof GuestSavedAddressError &&
        error.code === "VALIDATION_ERROR",
    );
    assert.deepEqual(listGuestSavedAddresses(), [created]);
  });

  it("rejects infinite coordinates on add without persistence", () => {
    for (const coordinates of [
      { latitude: Number.POSITIVE_INFINITY, longitude: 106.8 },
      { latitude: -6.2, longitude: Number.NEGATIVE_INFINITY },
    ]) {
      assert.throws(
        () => addGuestSavedAddress({ ...validInput, ...coordinates }),
        (error: unknown) =>
          error instanceof GuestSavedAddressError &&
          error.code === "VALIDATION_ERROR",
      );
    }

    assert.deepEqual(listGuestSavedAddresses(), []);
  });

  it("rejects infinite coordinates on update without mutation", () => {
    const created = addGuestSavedAddress(validInput);

    for (const coordinates of [
      { latitude: Number.NEGATIVE_INFINITY, longitude: 106.8 },
      { latitude: -6.2, longitude: Number.POSITIVE_INFINITY },
    ]) {
      assert.throws(
        () =>
          updateGuestSavedAddress(created.id, {
            ...validInput,
            ...coordinates,
          }),
        (error: unknown) =>
          error instanceof GuestSavedAddressError &&
          error.code === "VALIDATION_ERROR",
      );
    }

    assert.deepEqual(listGuestSavedAddresses(), [created]);
  });

  it("throws typed not-found errors for get, update, and delete", () => {
    assert.throws(
      () => getGuestSavedAddress("missing"),
      (error: unknown) =>
        error instanceof GuestSavedAddressError && error.code === "NOT_FOUND",
    );
    assert.throws(
      () => updateGuestSavedAddress("missing", validInput),
      (error: unknown) =>
        error instanceof GuestSavedAddressError && error.code === "NOT_FOUND",
    );
    assert.throws(
      () => deleteGuestSavedAddress("missing"),
      (error: unknown) =>
        error instanceof GuestSavedAddressError && error.code === "NOT_FOUND",
    );
  });
});

describe("guest saved address preservation", () => {
  it("preserves every non-address guest domain across mutations", () => {
    const before = readGuestEnvelope().envelope;
    const preserved = {
      customers: before.customers,
      history: before.history,
      vehicleFuelSettings: before.vehicleFuelSettings,
      activeRouteDraft: before.activeRouteDraft,
      importState: before.importState,
    };

    const created = addGuestSavedAddress(validInput);
    updateGuestSavedAddress(created.id, {
      ...validInput,
      label: "Alamat Baru",
    });
    deleteGuestSavedAddress(created.id);

    const after = readGuestEnvelope().envelope;
    assert.deepEqual(after.customers, preserved.customers);
    assert.deepEqual(after.history, preserved.history);
    assert.deepEqual(
      after.vehicleFuelSettings,
      preserved.vehicleFuelSettings,
    );
    assert.deepEqual(after.activeRouteDraft, preserved.activeRouteDraft);
    assert.deepEqual(after.importState, preserved.importState);
  });
});
