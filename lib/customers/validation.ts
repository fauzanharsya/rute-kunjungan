import type { Customer } from "@/types/domain";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isCoordinate(
  value: unknown,
  minimum: number,
  maximum: number,
): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= minimum &&
    value <= maximum
  );
}

export function parseAccountCustomer(
  value: unknown,
  expectedUserId: string,
): Customer | null {
  if (!isRecord(value)) return null;

  if (
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.userId !== expectedUserId ||
    typeof value.name !== "string" ||
    value.name.length === 0 ||
    typeof value.address !== "string" ||
    value.address.length === 0 ||
    (value.phone !== undefined &&
      value.phone !== null &&
      typeof value.phone !== "string") ||
    (value.notes !== undefined &&
      value.notes !== null &&
      typeof value.notes !== "string") ||
    !isCoordinate(value.latitude, -90, 90) ||
    !isCoordinate(value.longitude, -180, 180) ||
    !isDateString(value.createdAt) ||
    !isDateString(value.updatedAt)
  ) {
    return null;
  }

  return value as unknown as Customer;
}

export function parseAccountCustomerList(
  value: unknown,
  expectedUserId: string,
): Customer[] | null {
  if (!Array.isArray(value)) return null;

  const customers = value.map((customer) =>
    parseAccountCustomer(customer, expectedUserId),
  );
  return customers.every((customer) => customer !== null)
    ? (customers as Customer[])
    : null;
}
