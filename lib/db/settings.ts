import { prisma } from "@/lib/db/client";
import type { VehicleFuelSettings } from "@/types/domain";

export const defaultVehicleFuelSettings: VehicleFuelSettings = {
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
  fuelType: "Pertalite",
};

function mapToDomainSettings(
  settings: {
    userId: string;
    fuelConsumptionKmPerLiter: { toNumber: () => number };
    fuelPricePerLiter: { toNumber: () => number };
    fuelType: string | null;
    updatedAt: Date;
  }
): VehicleFuelSettings {
  return {
    userId: settings.userId,
    fuelConsumptionKmPerLiter: settings.fuelConsumptionKmPerLiter.toNumber(),
    fuelPricePerLiter: settings.fuelPricePerLiter.toNumber(),
    fuelType: settings.fuelType,
    updatedAt: settings.updatedAt.toISOString(),
  };
}

export async function getVehicleFuelSettings(
  userId: string
): Promise<VehicleFuelSettings> {
  const settings = await prisma.vehicleFuelSettings.findUnique({
    where: { userId },
  });

  if (!settings) {
    return { ...defaultVehicleFuelSettings };
  }

  return mapToDomainSettings(settings);
}

export async function upsertVehicleFuelSettings({
  userId,
  data,
}: {
  userId: string;
  data: VehicleFuelSettings;
}): Promise<VehicleFuelSettings> {
  const upserted = await prisma.vehicleFuelSettings.upsert({
    where: { userId },
    update: {
      fuelConsumptionKmPerLiter: data.fuelConsumptionKmPerLiter,
      fuelPricePerLiter: data.fuelPricePerLiter,
      fuelType: data.fuelType ?? null,
    },
    create: {
      userId,
      fuelConsumptionKmPerLiter: data.fuelConsumptionKmPerLiter,
      fuelPricePerLiter: data.fuelPricePerLiter,
      fuelType: data.fuelType ?? null,
    },
  });

  return mapToDomainSettings(upserted);
}
