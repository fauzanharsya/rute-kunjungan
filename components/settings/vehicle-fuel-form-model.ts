import type { VehicleFuelSettings } from "@/types/domain";

export interface VehicleFuelFormDraft {
  fuelConsumption: string;
  fuelPrice: string;
  fuelType: string;
}

export interface VehicleFuelFormErrors {
  fuelConsumption?: string;
  fuelPrice?: string;
  fuelType?: string;
}

export const DEFAULT_VEHICLE_FUEL_SETTINGS: VehicleFuelSettings = {
  fuelConsumptionKmPerLiter: 45,
  fuelPricePerLiter: 10000,
  fuelType: "Pertalite",
};

export function createVehicleFuelFormDraft(
  settings: VehicleFuelSettings = DEFAULT_VEHICLE_FUEL_SETTINGS,
): VehicleFuelFormDraft {
  return {
    fuelConsumption: String(settings.fuelConsumptionKmPerLiter),
    fuelPrice: String(settings.fuelPricePerLiter),
    fuelType: settings.fuelType?.trim() || "Pertalite",
  };
}

export function validateVehicleFuelFormDraft(
  draft: VehicleFuelFormDraft,
): VehicleFuelFormErrors {
  const errors: VehicleFuelFormErrors = {};
  const fuelConsumption = Number(draft.fuelConsumption);
  const fuelPrice = Number(draft.fuelPrice);

  if (
    draft.fuelConsumption.trim() === "" ||
    !Number.isFinite(fuelConsumption) ||
    fuelConsumption <= 0
  ) {
    errors.fuelConsumption = "Konsumsi BBM harus lebih dari 0.";
  }

  if (
    draft.fuelPrice.trim() === "" ||
    !Number.isFinite(fuelPrice) ||
    fuelPrice <= 0
  ) {
    errors.fuelPrice = "Harga BBM harus lebih dari 0.";
  }

  if (!draft.fuelType.trim()) {
    errors.fuelType = "Pilih jenis BBM.";
  }

  return errors;
}

export function toVehicleFuelSettings(
  draft: VehicleFuelFormDraft,
): VehicleFuelSettings | null {
  if (Object.keys(validateVehicleFuelFormDraft(draft)).length > 0) return null;

  return {
    fuelConsumptionKmPerLiter: Number(draft.fuelConsumption),
    fuelPricePerLiter: Number(draft.fuelPrice),
    fuelType: draft.fuelType.trim(),
  };
}
