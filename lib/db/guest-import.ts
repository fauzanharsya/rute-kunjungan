import { createHash, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";

import type { AuthIdentity } from "@/lib/auth/identity";
import type { GuestImportResult } from "@/lib/auth/import-guest-contract";
import { isGuestImportResult } from "@/lib/auth/import-guest-contract";
import { prisma } from "@/lib/db/client";
import { ensureUserProfile } from "@/lib/db/profile";
import {
  canonicalGuestImportJson,
  type CanonicalGuestCustomer,
  type CanonicalGuestImport,
} from "@/lib/guest/import-validation";

interface StoredReceipt {
  fingerprint: string;
  result: Prisma.JsonValue;
}

export class GuestImportConflictError extends Error {
  constructor(message = "Data tamu ini sudah pernah diimpor dengan isi berbeda.") {
    super(message);
    this.name = "GuestImportConflictError";
  }
}

export class GuestImportPersistenceError extends Error {
  constructor(message = "Impor data tamu gagal disimpan.") {
    super(message);
    this.name = "GuestImportPersistenceError";
  }
}

export function computeGuestImportFingerprint(
  envelope: CanonicalGuestImport,
): string {
  return createHash("sha256")
    .update(canonicalGuestImportJson(envelope), "utf8")
    .digest("hex");
}

export function buildCustomerIdMap(
  customers: CanonicalGuestCustomer[],
  createId: () => string = randomUUID,
): Record<string, string> {
  return Object.fromEntries(
    customers.map((customer) => [customer.sourceId, createId()]),
  );
}

export function mapImportedCustomerId(
  sourceId: string | null,
  customerIdMap: Record<string, string>,
): string | null {
  return sourceId ? customerIdMap[sourceId] ?? null : null;
}

export function resolveSettingsImportOutcome(
  settingsExist: boolean,
): "imported" | "skipped_existing" {
  return settingsExist ? "skipped_existing" : "imported";
}

export function resolveGuestImportReceipt(
  receipt: StoredReceipt,
  fingerprint: string,
): GuestImportResult {
  if (receipt.fingerprint !== fingerprint) {
    throw new GuestImportConflictError();
  }
  const storedResult: unknown = receipt.result;
  if (!isGuestImportResult(storedResult)) {
    throw new GuestImportPersistenceError();
  }
  return { ...storedResult, alreadyImported: true };
}

function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  if (typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (Array.isArray(value)) return value.map(toPrismaJson);
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [key, toPrismaJson(entry)]),
    );
  }
  throw new GuestImportPersistenceError();
}

async function findReceipt(
  userId: string,
  guestId: string,
): Promise<StoredReceipt | null> {
  return prisma.guestImportReceipt.findUnique({
    where: { userId_guestId: { userId, guestId } },
    select: { fingerprint: true, result: true },
  });
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  );
}

export async function importGuestData({
  identity,
  envelope,
}: {
  identity: AuthIdentity;
  envelope: CanonicalGuestImport;
}): Promise<GuestImportResult> {
  const fingerprint = computeGuestImportFingerprint(envelope);
  const existing = await findReceipt(identity.userId, envelope.guestId);
  if (existing) return resolveGuestImportReceipt(existing, fingerprint);

  try {
    return await prisma.$transaction(async (tx) => {
      const transactionReceipt = await tx.guestImportReceipt.findUnique({
        where: {
          userId_guestId: {
            userId: identity.userId,
            guestId: envelope.guestId,
          },
        },
        select: { fingerprint: true, result: true },
      });
      if (transactionReceipt) {
        return resolveGuestImportReceipt(transactionReceipt, fingerprint);
      }

      await ensureUserProfile(
        {
          userId: identity.userId,
          email: identity.email,
          fullName: identity.fullName,
        },
        tx,
      );

      const customerIdMap = buildCustomerIdMap(envelope.customers);
      for (const customer of envelope.customers) {
        await tx.customer.create({
          data: {
            id: customerIdMap[customer.sourceId],
            userId: identity.userId,
            name: customer.name,
            address: customer.address,
            phone: customer.phone,
            notes: customer.notes,
            latitude: customer.latitude,
            longitude: customer.longitude,
            createdAt: new Date(customer.createdAt),
            updatedAt: new Date(customer.updatedAt),
          },
        });
      }

      for (const address of envelope.savedAddresses) {
        await tx.savedAddress.create({
          data: {
            id: randomUUID(),
            userId: identity.userId,
            label: address.label,
            category: address.category,
            address: address.address,
            latitude: address.latitude,
            longitude: address.longitude,
            createdAt: new Date(address.createdAt),
            updatedAt: new Date(address.updatedAt),
          },
        });
      }

      const existingSettings = await tx.vehicleFuelSettings.findUnique({
        where: { userId: identity.userId },
        select: { id: true },
      });
      const settingsOutcome = resolveSettingsImportOutcome(Boolean(existingSettings));
      if (!existingSettings) {
        await tx.vehicleFuelSettings.create({
          data: {
            id: randomUUID(),
            userId: identity.userId,
            fuelConsumptionKmPerLiter:
              envelope.vehicleFuelSettings.fuelConsumptionKmPerLiter,
            fuelPricePerLiter: envelope.vehicleFuelSettings.fuelPricePerLiter,
            fuelType: envelope.vehicleFuelSettings.fuelType,
            updatedAt: new Date(envelope.vehicleFuelSettings.updatedAt),
          },
        });
      }

      for (const entry of envelope.history) {
        const start = entry.orderedStops[0];
        const end = entry.orderedStops.at(-1);
        if (!start || !end) throw new GuestImportPersistenceError();

        await tx.routePlan.create({
          data: {
            id: randomUUID(),
            userId: identity.userId,
            createdAt: new Date(entry.createdAt),
            startLabel: start.nameSnapshot,
            startAddress: start.addressSnapshot,
            startLatitude: start.latitude,
            startLongitude: start.longitude,
            endLabel: end.nameSnapshot,
            endAddress: end.addressSnapshot,
            endLatitude: end.latitude,
            endLongitude: end.longitude,
            totalDistanceMeters: entry.estimate.totalDistanceMeters,
            totalDurationSeconds: entry.estimate.totalDurationSeconds,
            estimatedFuelLiters: entry.estimate.estimatedFuelLiters,
            estimatedFuelCost: entry.estimate.estimatedFuelCost,
            fuelConsumptionKmPerLiterSnapshot:
              envelope.vehicleFuelSettings.fuelConsumptionKmPerLiter,
            fuelPricePerLiterSnapshot:
              envelope.vehicleFuelSettings.fuelPricePerLiter,
            routeGeometry: entry.routeGeometry
              ? toPrismaJson(entry.routeGeometry)
              : Prisma.DbNull,
            googleMapsSegments: toPrismaJson(entry.googleMapsSegments),
            status: "completed",
            stops: {
              create: entry.orderedStops.map((stop) => ({
                id: randomUUID(),
                orderIndex: stop.orderIndex,
                stopType: stop.stopType,
                customerId: mapImportedCustomerId(
                  stop.customerSourceId,
                  customerIdMap,
                ),
                nameSnapshot: stop.nameSnapshot,
                addressSnapshot: stop.addressSnapshot,
                latitude: stop.latitude,
                longitude: stop.longitude,
                segmentDistanceMeters: stop.segmentDistanceMeters,
                segmentDurationSeconds: stop.segmentDurationSeconds,
              })),
            },
          },
        });
      }

      const importedAt = new Date().toISOString();
      const result: GuestImportResult = {
        guestId: envelope.guestId,
        fingerprint,
        importedCustomers: envelope.customers.length,
        importedSavedAddresses: envelope.savedAddresses.length,
        importedHistoryEntries: envelope.history.length,
        settingsOutcome,
        customerIdMap,
        importedAt,
        alreadyImported: false,
      };
      await tx.guestImportReceipt.create({
        data: {
          id: randomUUID(),
          userId: identity.userId,
          guestId: envelope.guestId,
          fingerprint,
          result: toPrismaJson(result),
          importedAt: new Date(importedAt),
        },
      });
      return result;
    });
  } catch (error) {
    if (error instanceof GuestImportConflictError) throw error;
    if (isUniqueConstraintError(error)) {
      const committed = await findReceipt(identity.userId, envelope.guestId);
      if (committed) return resolveGuestImportReceipt(committed, fingerprint);
    }
    throw new GuestImportPersistenceError();
  }
}
