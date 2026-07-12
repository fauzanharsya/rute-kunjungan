import { NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { getAuthenticatedUser } from "@/lib/auth/server";
import {
  successResponse,
  errorResponse,
  unauthorizedError,
} from "@/lib/api/response";
import type { GuestEnvelope } from "@/lib/guest/types";

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return unauthorizedError();
    }

    const body: { envelope?: GuestEnvelope } = await request.json();
    const envelope = body.envelope;
    if (!envelope) {
      return errorResponse(
        "INVALID_PAYLOAD",
        "Data guest tidak ditemukan dalam permintaan.",
        400,
      );
    }

    // Check if there is actual data to import
    const hasData =
      envelope.customers.length > 0 ||
      envelope.savedAddresses.length > 0 ||
      envelope.history.length > 0;
    if (!hasData) {
      return errorResponse("NO_DATA", "Tidak ada data guest untuk diimpor.", 400);
    }

    // Ensure user profile exists
    let profile = await prisma.userProfile.findUnique({
      where: { id: user.id },
    });

    if (!profile) {
      profile = await prisma.userProfile.create({
        data: {
          id: user.id,
          fullName: user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "User",
          email: user.email ?? "",
        },
      });
    }

    // Import in a transaction
    await prisma.$transaction(async (tx) => {
      // 1. Import customers
      if (envelope.customers.length > 0) {
        for (const c of envelope.customers) {
          await tx.customer.create({
            data: {
              id: c.id,
              userId: user.id,
              name: c.name,
              address: c.address,
              phone: c.phone ?? null,
              notes: c.notes ?? null,
              latitude: c.latitude,
              longitude: c.longitude,
            },
          });
        }
      }

      // 2. Import saved addresses
      if (envelope.savedAddresses.length > 0) {
        for (const addr of envelope.savedAddresses) {
          await tx.savedAddress.create({
            data: {
              id: addr.id,
              userId: user.id,
              label: addr.label,
              category: addr.category ?? null,
              address: addr.address,
              latitude: addr.latitude,
              longitude: addr.longitude,
            },
          });
        }
      }

      // 3. Import/update vehicle fuel settings
      if (envelope.vehicleFuelSettings) {
        const existingSettings = await tx.vehicleFuelSettings.findUnique({
          where: { userId: user.id },
        });

        const settingsData = {
          fuelConsumptionKmPerLiter:
            envelope.vehicleFuelSettings.fuelConsumptionKmPerLiter,
          fuelPricePerLiter: envelope.vehicleFuelSettings.fuelPricePerLiter,
          fuelType: envelope.vehicleFuelSettings.fuelType ?? null,
        };

        if (existingSettings) {
          await tx.vehicleFuelSettings.update({
            where: { userId: user.id },
            data: settingsData,
          });
        } else {
          await tx.vehicleFuelSettings.create({
            data: {
              userId: user.id,
              ...settingsData,
            },
          });
        }
      }

      // 4. Import history (route plans + stops)
      if (envelope.history.length > 0) {
        for (const entry of envelope.history) {
          const firstStop = entry.orderedStops[0];
          const lastStop = entry.orderedStops[entry.orderedStops.length - 1];

          if (!firstStop || !lastStop) continue;

          const routePlan = await tx.routePlan.create({
            data: {
              userId: user.id,
              startLabel: firstStop.nameSnapshot,
              startAddress: firstStop.addressSnapshot,
              startLatitude: firstStop.latitude,
              startLongitude: firstStop.longitude,
              endLabel: lastStop.nameSnapshot,
              endAddress: lastStop.addressSnapshot,
              endLatitude: lastStop.latitude,
              endLongitude: lastStop.longitude,
              totalDistanceMeters: entry.estimate.totalDistanceMeters,
              totalDurationSeconds: entry.estimate.totalDurationSeconds,
              estimatedFuelLiters: entry.estimate.estimatedFuelLiters,
              estimatedFuelCost: entry.estimate.estimatedFuelCost,
              fuelConsumptionKmPerLiterSnapshot: 0,
              fuelPricePerLiterSnapshot: 0,
              status: "completed",
            },
          });

          for (const stop of entry.orderedStops) {
            await tx.routeStopSnapshot.create({
              data: {
                routePlanId: routePlan.id,
                orderIndex: stop.orderIndex,
                stopType: stop.stopType,
                customerId: stop.customerId ?? null,
                nameSnapshot: stop.nameSnapshot,
                addressSnapshot: stop.addressSnapshot,
                latitude: stop.latitude,
                longitude: stop.longitude,
                segmentDistanceMeters: stop.segmentDistanceMeters ?? null,
                segmentDurationSeconds: stop.segmentDurationSeconds ?? null,
              },
            });
          }
        }
      }
    });

    return successResponse({ imported: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengimpor data guest.";
    return errorResponse("IMPORT_FAILED", message, 500);
  }
}
