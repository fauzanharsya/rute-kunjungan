import { validateLocationPoint, type ValidationError } from "@/lib/validation/domain";
import type { LocationPoint } from "@/types/domain";

export const MAX_OPTIMIZE_CUSTOMERS = 50;

export interface AccountOptimizeRequest {
  mode: "account";
  startPoint: LocationPoint;
  customerIds: string[];
  endPoint: LocationPoint;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isAccountOptimizeIntent(value: unknown): boolean {
  return isRecord(value) && value.mode === "account";
}

export function parseAccountOptimizeRequest(value: unknown):
  | { valid: true; data: AccountOptimizeRequest }
  | { valid: false; errors: ValidationError[] } {
  if (!isRecord(value)) {
    return {
      valid: false,
      errors: [{ field: "body", message: "Body request tidak valid." }],
    };
  }

  const errors: ValidationError[] = [];
  const startError = validateLocationPoint(value.startPoint, "startPoint");
  if (startError) errors.push(startError);
  const endError = validateLocationPoint(value.endPoint, "endPoint");
  if (endError) errors.push(endError);

  if (!Array.isArray(value.customerIds) || value.customerIds.length === 0) {
    errors.push({
      field: "customerIds",
      message: "Pilih minimal satu pelanggan untuk dijadwalkan kunjungan.",
    });
  } else if (value.customerIds.length > MAX_OPTIMIZE_CUSTOMERS) {
    errors.push({
      field: "customerIds",
      message: `Maksimal ${MAX_OPTIMIZE_CUSTOMERS} pelanggan dapat dipilih dalam satu rencana.`,
    });
  } else {
    const seen = new Set<string>();
    value.customerIds.forEach((customerId, index) => {
      if (
        typeof customerId !== "string" ||
        customerId.length === 0 ||
        customerId.length > 120
      ) {
        errors.push({
          field: `customerIds[${index}]`,
          message: "ID pelanggan tidak valid.",
        });
      } else if (seen.has(customerId)) {
        errors.push({
          field: `customerIds[${index}]`,
          message: "ID pelanggan tidak boleh duplikat.",
        });
      } else {
        seen.add(customerId);
      }
    });
  }

  if (errors.length > 0) return { valid: false, errors };
  return {
    valid: true,
    data: {
      mode: "account",
      startPoint: value.startPoint as LocationPoint,
      customerIds: value.customerIds as string[],
      endPoint: value.endPoint as LocationPoint,
    },
  };
}
