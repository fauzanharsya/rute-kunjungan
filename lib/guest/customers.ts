import type { Customer } from "@/types/domain";
import type { CustomerInput, ValidationError } from "@/lib/validation/domain";
import { validateCustomerInput } from "@/lib/validation/domain";
import { readGuestEnvelope, writeGuestEnvelope } from "./store";

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

export class GuestCustomerError extends Error {
  public readonly code: string;
  public readonly validationErrors?: ValidationError[];

  constructor(
    message: string,
    code: string,
    validationErrors?: ValidationError[],
  ) {
    super(message);
    this.name = "GuestCustomerError";
    this.code = code;
    this.validationErrors = validationErrors;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createCustomerId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `cust_${timestamp}${random}`;
}

// ---------------------------------------------------------------------------
// CRUD
// ---------------------------------------------------------------------------

export function addGuestCustomer(input: CustomerInput): Customer {
  const validation = validateCustomerInput(input);
  if (!validation.valid) {
    throw new GuestCustomerError(
      "Data pelanggan tidak valid.",
      "VALIDATION_ERROR",
      validation.errors,
    );
  }

  const result = readGuestEnvelope();
  const now = new Date().toISOString();

  const customer: Customer = {
    id: createCustomerId(),
    name: input.name.trim(),
    address: input.address.trim(),
    phone: input.phone?.trim() ?? null,
    notes: input.notes?.trim() ?? null,
    latitude: input.latitude,
    longitude: input.longitude,
    createdAt: now,
    updatedAt: now,
  };

  const envelope = {
    ...result.envelope,
    customers: [...result.envelope.customers, customer],
  };
  writeGuestEnvelope(envelope);

  return customer;
}

export function updateGuestCustomer(
  customerId: string,
  input: CustomerInput,
): Customer {
  const validation = validateCustomerInput(input);
  if (!validation.valid) {
    throw new GuestCustomerError(
      "Data pelanggan tidak valid.",
      "VALIDATION_ERROR",
      validation.errors,
    );
  }

  const result = readGuestEnvelope();
  const index = result.envelope.customers.findIndex((c) => c.id === customerId);

  if (index === -1) {
    throw new GuestCustomerError("Pelanggan tidak ditemukan.", "NOT_FOUND");
  }

  const now = new Date().toISOString();
  const existing = result.envelope.customers[index]!;
  const updated: Customer = {
    ...existing,
    name: input.name.trim(),
    address: input.address.trim(),
    phone: input.phone !== undefined ? (input.phone?.trim() ?? null) : existing.phone,
    notes: input.notes !== undefined ? (input.notes?.trim() ?? null) : existing.notes,
    latitude: input.latitude,
    longitude: input.longitude,
    updatedAt: now,
  };

  const customers = result.envelope.customers.map((c, i) =>
    i === index ? updated : c,
  );
  writeGuestEnvelope({ ...result.envelope, customers });

  return updated;
}

export function deleteGuestCustomer(customerId: string): void {
  const result = readGuestEnvelope();

  // block deletion if customer is selected in active route draft
  if (result.envelope.activeRouteDraft) {
    const isSelected =
      result.envelope.activeRouteDraft.selectedCustomerIds.includes(customerId);
    if (isSelected) {
      throw new GuestCustomerError(
        "Pelanggan ini sedang digunakan dalam draft rute aktif. Hapus atau selesaikan draft terlebih dahulu.",
        "IN_USE",
      );
    }
  }

  const index = result.envelope.customers.findIndex((c) => c.id === customerId);
  if (index === -1) {
    throw new GuestCustomerError("Pelanggan tidak ditemukan.", "NOT_FOUND");
  }

  const customers = result.envelope.customers.filter(
    (_, i) => i !== index,
  );
  writeGuestEnvelope({ ...result.envelope, customers });
}

export function getGuestCustomer(customerId: string): Customer | undefined {
  const result = readGuestEnvelope();
  return result.envelope.customers.find((c) => c.id === customerId);
}

export function listGuestCustomers(): Customer[] {
  const result = readGuestEnvelope();
  return [...result.envelope.customers];
}

export function searchGuestCustomers(query: string): Customer[] {
  const result = readGuestEnvelope();
  const lower = query.toLowerCase().trim();
  if (!lower) return [...result.envelope.customers];

  return result.envelope.customers.filter((c) => {
    const nameMatch = c.name.toLowerCase().includes(lower);
    const addressMatch = c.address.toLowerCase().includes(lower);
    const phoneMatch = c.phone?.toLowerCase().includes(lower) ?? false;
    return nameMatch || addressMatch || phoneMatch;
  });
}
