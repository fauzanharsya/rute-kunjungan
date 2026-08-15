import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { Prisma } from "@prisma/client";

import type { GuestImportResult } from "@/lib/auth/import-guest-contract";
import {
  buildCustomerIdMap,
  computeGuestImportFingerprint,
  GuestImportConflictError,
  mapImportedCustomerId,
  resolveGuestImportReceipt,
  resolveSettingsImportOutcome,
} from "@/lib/db/guest-import";
import {
  validateAndCanonicalizeGuestImport,
  type CanonicalGuestImport,
} from "@/lib/guest/import-validation";

function createEnvelope(): Record<string, unknown> {
  const createdAt = "2026-08-10T10:00:00.000Z";
  const start = {
    id: "stop_start",
    orderIndex: 0,
    stopType: "start",
    customerId: null,
    nameSnapshot: "Kantor",
    addressSnapshot: "Jl. Awal",
    latitude: -6.2,
    longitude: 106.8,
    segmentDistanceMeters: null,
    segmentDurationSeconds: null,
  };
  const customerStop = {
    id: "stop_customer",
    orderIndex: 1,
    stopType: "customer",
    customerId: "cust_source",
    nameSnapshot: "Pelanggan",
    addressSnapshot: "Jl. Pelanggan",
    latitude: -6.21,
    longitude: 106.81,
    segmentDistanceMeters: 1200,
    segmentDurationSeconds: 600,
  };
  const deletedCustomerStop = {
    id: "stop_deleted",
    orderIndex: 2,
    stopType: "customer",
    customerId: "cust_deleted",
    nameSnapshot: "Pelanggan Lama",
    addressSnapshot: "Jl. Lama",
    latitude: -6.22,
    longitude: 106.82,
    segmentDistanceMeters: 800,
    segmentDurationSeconds: 400,
  };
  const end = {
    id: "stop_end",
    orderIndex: 3,
    stopType: "end",
    customerId: null,
    nameSnapshot: "Kantor",
    addressSnapshot: "Jl. Awal",
    latitude: -6.2,
    longitude: 106.8,
    segmentDistanceMeters: 1000,
    segmentDurationSeconds: 500,
  };
  const point = {
    label: "Kantor",
    address: "Jl. Awal",
    latitude: -6.2,
    longitude: 106.8,
    source: "manual",
  };

  return {
    version: 1,
    guestId: "guest_source",
    customers: [
      {
        id: "cust_source",
        name: "Pelanggan",
        address: "Jl. Pelanggan",
        phone: "08123",
        notes: null,
        latitude: -6.21,
        longitude: 106.81,
        createdAt,
        updatedAt: createdAt,
      },
    ],
    savedAddresses: [
      {
        id: "addr_source",
        label: "Kantor",
        category: "Usaha",
        address: "Jl. Awal",
        latitude: -6.2,
        longitude: 106.8,
        createdAt,
        updatedAt: createdAt,
      },
    ],
    vehicleFuelSettings: {
      fuelConsumptionKmPerLiter: 45,
      fuelPricePerLiter: 10000,
      fuelType: "Pertalite",
      updatedAt: createdAt,
    },
    history: [
      {
        routePlanId: "route_source",
        orderedStops: [start, customerStop, deletedCustomerStop, end],
        estimate: {
          totalDistanceMeters: 3000,
          totalDurationSeconds: 1500,
          estimatedFuelLiters: 0.067,
          estimatedFuelCost: 670,
        },
        routeGeometry: {
          type: "LineString",
          coordinates: [
            [106.8, -6.2],
            [106.81, -6.21],
          ],
        },
        googleMapsSegments: [
          {
            index: 0,
            label: "Bagian 1",
            origin: point,
            destination: point,
            waypoints: [],
            url: "https://www.google.com/maps/dir/?api=1",
          },
        ],
        createdAt,
      },
    ],
  };
}

function canonicalEnvelope(): CanonicalGuestImport {
  const validation = validateAndCanonicalizeGuestImport(createEnvelope());
  assert.equal(validation.success, true);
  assert.ok(validation.data);
  return validation.data;
}

describe("guest import validation and canonicalization", () => {
  it("preserves timestamps, estimates, geometry, segments, and source references", () => {
    const envelope = canonicalEnvelope();
    const history = envelope.history[0];
    assert.equal(history?.createdAt, "2026-08-10T10:00:00.000Z");
    assert.equal(history?.estimate.totalDistanceMeters, 3000);
    assert.deepEqual(history?.routeGeometry?.coordinates[1], [106.81, -6.21]);
    assert.equal(history?.googleMapsSegments[0]?.label, "Bagian 1");
    assert.equal(history?.orderedStops[1]?.customerSourceId, "cust_source");
  });

  it("rejects malformed coordinates and stop order", () => {
    const invalidCoordinate = createEnvelope();
    const customers = invalidCoordinate.customers as Array<Record<string, unknown>>;
    customers[0]!.latitude = 100;
    assert.equal(validateAndCanonicalizeGuestImport(invalidCoordinate).success, false);

    const invalidOrder = createEnvelope();
    const history = invalidOrder.history as Array<Record<string, unknown>>;
    const stops = history[0]!.orderedStops as Array<Record<string, unknown>>;
    stops[1]!.orderIndex = 9;
    assert.equal(validateAndCanonicalizeGuestImport(invalidOrder).success, false);
  });

  it("canonicalizes collection order without mutating the input", () => {
    const original = createEnvelope();
    const customers = original.customers as Array<Record<string, unknown>>;
    customers.push({
      ...customers[0]!,
      id: "cust_another",
      name: "Pelanggan Lain",
    });
    const addresses = original.savedAddresses as Array<Record<string, unknown>>;
    addresses.push({
      ...addresses[0]!,
      id: "addr_another",
      label: "Gudang",
    });
    const histories = original.history as Array<Record<string, unknown>>;
    const secondHistory = structuredClone(histories[0]!);
    secondHistory.routePlanId = "route_another";
    const secondStops = secondHistory.orderedStops as Array<Record<string, unknown>>;
    secondStops.forEach((entry, index) => {
      entry.id = `another_stop_${index}`;
    });
    histories.push(secondHistory);

    for (const entry of histories) {
      const segments = entry.googleMapsSegments as Array<Record<string, unknown>>;
      segments.push({ ...segments[0]!, index: 1, label: "Bagian 2" });
    }

    const reordered = structuredClone(original);
    (reordered.customers as unknown[]).reverse();
    (reordered.savedAddresses as unknown[]).reverse();
    const reorderedHistories = reordered.history as Array<Record<string, unknown>>;
    reorderedHistories.reverse();
    for (const entry of reorderedHistories) {
      (entry.orderedStops as unknown[]).reverse();
      (entry.googleMapsSegments as unknown[]).reverse();
    }

    const originalValidation = validateAndCanonicalizeGuestImport(original);
    const reorderedValidation = validateAndCanonicalizeGuestImport(reordered);
    assert.ok(originalValidation.data);
    assert.ok(reorderedValidation.data);
    assert.equal(
      computeGuestImportFingerprint(originalValidation.data),
      computeGuestImportFingerprint(reorderedValidation.data),
    );
    assert.equal(
      (reordered.customers as Array<Record<string, unknown>>)[0]?.id,
      "cust_another",
    );
    assert.equal(
      (reorderedHistories[0]?.orderedStops as Array<Record<string, unknown>>)[0]
        ?.orderIndex,
      3,
    );
  });

  it("accepts settings-only data and fingerprints settings changes", () => {
    const first = createEnvelope();
    first.customers = [];
    first.savedAddresses = [];
    first.history = [];
    const second = structuredClone(first);
    const secondSettings = second.vehicleFuelSettings as Record<string, unknown>;
    secondSettings.fuelPricePerLiter = 12000;

    const firstValidation = validateAndCanonicalizeGuestImport(first);
    const secondValidation = validateAndCanonicalizeGuestImport(second);
    assert.ok(firstValidation.data);
    assert.ok(secondValidation.data);
    assert.notEqual(
      computeGuestImportFingerprint(firstValidation.data),
      computeGuestImportFingerprint(secondValidation.data),
    );
  });
});

describe("guest import idempotency and mapping", () => {
  it("produces canonical fingerprints and detects changed payloads", () => {
    const first = canonicalEnvelope();
    const second = canonicalEnvelope();
    assert.equal(
      computeGuestImportFingerprint(first),
      computeGuestImportFingerprint(second),
    );
    second.customers[0]!.name = "Berubah";
    assert.notEqual(
      computeGuestImportFingerprint(first),
      computeGuestImportFingerprint(second),
    );
  });

  it("maps source customer ids to server UUIDs and clears deleted references", () => {
    const envelope = canonicalEnvelope();
    const ids = ["11111111-1111-4111-8111-111111111111"];
    const mapping = buildCustomerIdMap(envelope.customers, () => ids.shift()!);
    assert.equal(mapping.cust_source, "11111111-1111-4111-8111-111111111111");
    assert.equal(
      mapImportedCustomerId("cust_source", mapping),
      "11111111-1111-4111-8111-111111111111",
    );
    assert.equal(mapImportedCustomerId("cust_deleted", mapping), null);
  });

  it("returns stored result for same receipt and conflicts on changed fingerprint", () => {
    const result: GuestImportResult = {
      guestId: "guest_source",
      fingerprint: "a".repeat(64),
      importedCustomers: 1,
      importedSavedAddresses: 1,
      importedHistoryEntries: 1,
      settingsOutcome: "imported",
      customerIdMap: {
        cust_source: "11111111-1111-4111-8111-111111111111",
      },
      importedAt: "2026-08-10T10:00:00.000Z",
      alreadyImported: false,
    };
    const receipt = {
      fingerprint: result.fingerprint,
      result: result as unknown as Prisma.JsonValue,
    };
    assert.equal(
      resolveGuestImportReceipt(receipt, result.fingerprint).alreadyImported,
      true,
    );
    assert.throws(
      () => resolveGuestImportReceipt(receipt, "b".repeat(64)),
      GuestImportConflictError,
    );
  });

  it("never overwrites existing settings", () => {
    assert.equal(resolveSettingsImportOutcome(false), "imported");
    assert.equal(resolveSettingsImportOutcome(true), "skipped_existing");
  });
});
