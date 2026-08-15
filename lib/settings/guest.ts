import {
  readGuestEnvelope,
  writeGuestEnvelope,
  type GuestEnvelopeResult,
} from "@/lib/guest/store";
import { VehicleFuelSettingsError } from "@/lib/settings/errors";
import type { VehicleFuelSettingsAdapter } from "@/lib/settings/client";
import { validateVehicleFuelSettings } from "@/lib/validation/domain";
import type { VehicleFuelSettings } from "@/types/domain";

export function createGuestVehicleFuelSettingsAdapter(
  dependencies: {
    readEnvelope?: () => GuestEnvelopeResult;
    writeEnvelope?: (envelope: GuestEnvelopeResult["envelope"]) => void;
    now?: () => Date;
  } = {},
): VehicleFuelSettingsAdapter {
  const readEnvelope = dependencies.readEnvelope ?? readGuestEnvelope;
  const writeEnvelope = dependencies.writeEnvelope ?? writeGuestEnvelope;
  const now = dependencies.now ?? (() => new Date());

  return {
    get: async () => ({ ...readEnvelope().envelope.vehicleFuelSettings }),
    update: async (settings: VehicleFuelSettings) => {
      const validation = validateVehicleFuelSettings(settings);
      if (!validation.valid) {
        throw new VehicleFuelSettingsError(
          "Pengaturan kendaraan dan bensin tidak valid.",
          "VALIDATION_ERROR",
          { details: validation.errors },
        );
      }

      const result = readEnvelope();
      const updated: VehicleFuelSettings = {
        fuelConsumptionKmPerLiter: settings.fuelConsumptionKmPerLiter,
        fuelPricePerLiter: settings.fuelPricePerLiter,
        fuelType: settings.fuelType,
        updatedAt: now().toISOString(),
      };
      writeEnvelope({
        ...result.envelope,
        vehicleFuelSettings: updated,
      });
      return { ...updated };
    },
  };
}
