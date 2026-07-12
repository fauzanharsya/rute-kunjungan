import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import { readGuestEnvelope, writeGuestEnvelope } from "@/lib/guest/store";
import type { Customer } from "@/types/domain";
import type { CustomerInput } from "@/lib/validation/domain";

import {
  addGuestCustomer,
  updateGuestCustomer,
  deleteGuestCustomer,
  getGuestCustomer,
  listGuestCustomers,
  searchGuestCustomers,
  GuestCustomerError,
} from "@/lib/guest/customers";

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

const validInput: CustomerInput = {
  name: "Budi Santoso",
  address: "Jl. Merdeka No. 10, Jakarta",
  phone: "08123456789",
  notes: "Langganan tetap",
  latitude: -6.2088,
  longitude: 106.8456,
};

const secondInput: CustomerInput = {
  name: "Siti Rahmawati",
  address: "Jl. Sudirman No. 25, Bandung",
  phone: "08765432100",
  latitude: -6.9175,
  longitude: 107.6191,
};

function seedCustomers(count: number): Customer[] {
  const created: Customer[] = [];
  for (let i = 1; i <= count; i++) {
    const cust = addGuestCustomer({
      name: `Customer ${i}`,
      address: `Jl. Test No. ${i}`,
      latitude: -6.2 - i * 0.01,
      longitude: 106.8 + i * 0.01,
    });
    created.push(cust);
  }
  return created;
}

function setActiveDraftWithCustomerIds(ids: string[]): void {
  const result = readGuestEnvelope();
  writeGuestEnvelope({
    ...result.envelope,
    activeRouteDraft: {
      id: "draft_test_001",
      currentStep: "customers",
      startPoint: null,
      selectedCustomerIds: ids,
      endPoint: null,
      endPointMode: "same_as_start",
      updatedAt: "2026-07-01T00:00:00.000Z",
    },
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("Guest Customers — add", () => {
  it("should add a valid customer and return it with an id and timestamps", () => {
    const customer = addGuestCustomer(validInput);

    assert.ok(customer.id.startsWith("cust_"), "id must start with cust_");
    assert.equal(customer.name, "Budi Santoso");
    assert.equal(customer.address, "Jl. Merdeka No. 10, Jakarta");
    assert.equal(customer.phone, "08123456789");
    assert.equal(customer.notes, "Langganan tetap");
    assert.equal(customer.latitude, -6.2088);
    assert.equal(customer.longitude, 106.8456);
    assert.ok(customer.createdAt, "createdAt must be set");
    assert.equal(customer.createdAt, customer.updatedAt);
  });

  it("should reject input with missing name", () => {
    assert.throws(
      () =>
        addGuestCustomer({
          name: "",
          address: "Jl. Test",
          latitude: -6.2,
          longitude: 106.8,
        }),
      (err: unknown) =>
        err instanceof GuestCustomerError &&
        err.code === "VALIDATION_ERROR" &&
        err.validationErrors !== undefined &&
        err.validationErrors.some((e) => e.field === "name"),
    );
  });

  it("should reject input with invalid latitude", () => {
    assert.throws(
      () =>
        addGuestCustomer({
          name: "Valid Name",
          address: "Jl. Test",
          latitude: 100,
          longitude: 106.8,
        }),
      (err: unknown) =>
        err instanceof GuestCustomerError &&
        err.code === "VALIDATION_ERROR",
    );
  });
});

describe("Guest Customers — list / get", () => {
  it("should return an empty list when no customers exist", () => {
    const list = listGuestCustomers();
    assert.equal(list.length, 0);
  });

  it("should list all added customers", () => {
    const c1 = addGuestCustomer(validInput);
    const c2 = addGuestCustomer(secondInput);

    const list = listGuestCustomers();
    assert.equal(list.length, 2);
    assert.equal(list[0]?.id, c1.id);
    assert.equal(list[1]?.id, c2.id);
  });

  it("should get a customer by id", () => {
    const customer = addGuestCustomer(validInput);
    const found = getGuestCustomer(customer.id);
    assert.ok(found);
    assert.equal(found?.id, customer.id);
  });

  it("should return undefined for a non-existent id", () => {
    const found = getGuestCustomer("nonexistent_id");
    assert.equal(found, undefined);
  });
});

describe("Guest Customers — update", () => {
  it("should update an existing customer's fields", () => {
    const customer = addGuestCustomer(validInput);

    const updated = updateGuestCustomer(customer.id, {
      name: "Budi Santoso Baru",
      address: "Jl. Baru No. 5",
      latitude: -6.3,
      longitude: 106.9,
    });

    assert.equal(updated.name, "Budi Santoso Baru");
    assert.equal(updated.address, "Jl. Baru No. 5");
    assert.equal(updated.latitude, -6.3);
    assert.equal(updated.longitude, 106.9);
    // Fields not in input are preserved
    assert.equal(updated.phone, "08123456789");
    assert.equal(updated.notes, "Langganan tetap");
    // updatedAt is a valid ISO date and not earlier than createdAt
    assert.ok(
      !Number.isNaN(Date.parse(updated.updatedAt)),
      "updatedAt must be a valid ISO date",
    );
    assert.ok(
      new Date(updated.updatedAt).getTime() >= new Date(updated.createdAt).getTime(),
      "updatedAt must not be before createdAt",
    );
  });

  it("should reject update when customer does not exist", () => {
    assert.throws(
      () =>
        updateGuestCustomer("ghost_id", {
          name: "Any",
          address: "Jl. Any",
          latitude: -6.0,
          longitude: 106.0,
        }),
      (err: unknown) =>
        err instanceof GuestCustomerError && err.code === "NOT_FOUND",
    );
  });

  it("should reject update with invalid data", () => {
    const customer = addGuestCustomer(validInput);

    assert.throws(
      () =>
        updateGuestCustomer(customer.id, {
          name: "",
          address: "",
          latitude: -6.0,
          longitude: 106.0,
        }),
      (err: unknown) =>
        err instanceof GuestCustomerError &&
        err.code === "VALIDATION_ERROR",
    );
  });
});

describe("Guest Customers — delete", () => {
  it("should delete a customer and remove it from the list", () => {
    const [c1, c2] = seedCustomers(2);
    assert.ok(c1, "first customer must exist");
    assert.ok(c2, "second customer must exist");
    assert.equal(listGuestCustomers().length, 2);

    deleteGuestCustomer(c1.id);

    const list = listGuestCustomers();
    assert.equal(list.length, 1);
    assert.equal(list[0]?.id, c2.id);
  });

  it("should throw NOT_FOUND when deleting a non-existent customer", () => {
    assert.throws(
      () => deleteGuestCustomer("ghost_id"),
      (err: unknown) =>
        err instanceof GuestCustomerError && err.code === "NOT_FOUND",
    );
  });

  it("should block deletion when customer is in active route draft", () => {
    const customer = addGuestCustomer(validInput);
    setActiveDraftWithCustomerIds([customer.id]);

    assert.throws(
      () => deleteGuestCustomer(customer.id),
      (err: unknown) =>
        err instanceof GuestCustomerError && err.code === "IN_USE",
    );

    // Customer is still in the list
    assert.equal(listGuestCustomers().length, 1);
  });

  it("should allow deletion when customer is not in the active draft", () => {
    const customer = addGuestCustomer(validInput);
    const otherCustomer = addGuestCustomer(secondInput);
    setActiveDraftWithCustomerIds([otherCustomer.id]);

    // Should succeed because customer.id is not in the draft
    deleteGuestCustomer(customer.id);
    assert.equal(listGuestCustomers().length, 1);
  });

  it("should allow deletion when draft in a later step but customer not selected", () => {
    const customer = addGuestCustomer(validInput);
    // draft exists but selectedCustomerIds is empty
    setActiveDraftWithCustomerIds([]);

    deleteGuestCustomer(customer.id);
    assert.equal(listGuestCustomers().length, 0);
  });

  it("should allow deletion when no active draft exists", () => {
    const customer = addGuestCustomer(validInput);
    // activeRouteDraft is null by default

    deleteGuestCustomer(customer.id);
    assert.equal(listGuestCustomers().length, 0);
  });
});

describe("Guest Customers — search", () => {
  it("should find customers by name (case-insensitive)", () => {
    addGuestCustomer(validInput); // "Budi Santoso"
    addGuestCustomer(secondInput); // "Siti Rahmawati"

    const results = searchGuestCustomers("budi");
    assert.equal(results.length, 1);
    assert.equal(results[0]?.name, "Budi Santoso");
  });

  it("should find customers by address (partial match)", () => {
    addGuestCustomer(validInput); // "Jl. Merdeka No. 10, Jakarta"
    addGuestCustomer(secondInput); // "Jl. Sudirman No. 25, Bandung"

    const results = searchGuestCustomers("Sudirman");
    assert.equal(results.length, 1);
    assert.equal(results[0]?.name, "Siti Rahmawati");
  });

  it("should find customers by phone", () => {
    addGuestCustomer(validInput); // phone: 08123456789
    addGuestCustomer(secondInput); // phone: 08765432100

    const results = searchGuestCustomers("56789");
    assert.equal(results.length, 1);
    assert.equal(results[0]?.name, "Budi Santoso");
  });

  it("should return all customers for an empty query", () => {
    addGuestCustomer(validInput);
    addGuestCustomer(secondInput);

    const results = searchGuestCustomers("");
    assert.equal(results.length, 2);
  });

  it("should return empty array when no match is found", () => {
    addGuestCustomer(validInput);

    const results = searchGuestCustomers("zzzzz");
    assert.equal(results.length, 0);
  });

  it("should trim whitespace from query", () => {
    addGuestCustomer(validInput);

    const results = searchGuestCustomers("  budi  ");
    assert.equal(results.length, 1);
    assert.equal(results[0]?.name, "Budi Santoso");
  });
});

describe("Guest Customers — validation edge cases", () => {
  it("should default phone and notes to null when not provided", () => {
    const customer = addGuestCustomer({
      name: "Minimal",
      address: "Jl. Minimal",
      latitude: -6.0,
      longitude: 106.0,
    });

    assert.equal(customer.phone, null);
    assert.equal(customer.notes, null);
  });

  it("should preserve data through add+list+get cycle", () => {
    const added = addGuestCustomer(validInput);

    const list = listGuestCustomers();
    assert.equal(list.length, 1);

    const fetched = getGuestCustomer(added.id);
    assert.ok(fetched);
    assert.equal(fetched?.name, added.name);
    assert.equal(fetched?.address, added.address);
    assert.equal(fetched?.latitude, added.latitude);
    assert.equal(fetched?.longitude, added.longitude);
  });
});
