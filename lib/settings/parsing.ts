import type { ApiErrorDetail } from "@/lib/api/response";
import { validateVehicleFuelSettings } from "@/lib/validation/domain";
import type { VehicleFuelSettings } from "@/types/domain";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isOptionalNonEmptyString(value: unknown): boolean {
  return value === undefined || (typeof value === "string" && value.length > 0);
}

export function parseVehicleFuelSettings(
  value: unknown,
): VehicleFuelSettings | null {
  if (!isRecord(value)) return null;

  const validation = validateVehicleFuelSettings(value);
  if (
    !validation.valid ||
    !Number.isFinite(value.fuelConsumptionKmPerLiter) ||
    !Number.isFinite(value.fuelPricePerLiter) ||
    !isOptionalNonEmptyString(value.id) ||
    !isOptionalNonEmptyString(value.userId) ||
    (value.updatedAt !== undefined &&
      (typeof value.updatedAt !== "string" ||
        Number.isNaN(Date.parse(value.updatedAt))))
  ) {
    return null;
  }

  const settings: VehicleFuelSettings = {
    fuelConsumptionKmPerLiter: value.fuelConsumptionKmPerLiter as number,
    fuelPricePerLiter: value.fuelPricePerLiter as number,
  };
  if (value.id !== undefined) settings.id = value.id as string;
  if (value.userId !== undefined) settings.userId = value.userId as string;
  if (value.fuelType !== undefined) {
    settings.fuelType = value.fuelType as string | null;
  }
  if (value.updatedAt !== undefined) settings.updatedAt = value.updatedAt as string;
  return settings;
}

export function parseApiErrorDetails(
  value: unknown,
): Record<string, unknown> | ApiErrorDetail[] | undefined {
  if (Array.isArray(value)) {
    const valid = value.every(
      (detail) =>
        isRecord(detail) &&
        typeof detail.message === "string" &&
        (detail.field === undefined || typeof detail.field === "string"),
    );
    return valid ? (value as ApiErrorDetail[]) : undefined;
  }
  return isRecord(value) ? value : undefined;
}

export function isSettingsApiErrorBody(
  value: unknown,
): value is { error: Record<string, unknown> } {
  return isRecord(value) && isRecord(value.error);
}

export function getSettingsApiData(value: unknown): unknown {
  return isRecord(value) && "data" in value ? value.data : undefined;
}
