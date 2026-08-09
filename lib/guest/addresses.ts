import type { SavedAddress } from "@/types/domain";
import {
  validateAddressInput,
  type AddressInput,
  type ValidationError,
} from "@/lib/validation/domain";
import { readGuestEnvelope, writeGuestEnvelope } from "./store";

export type GuestSavedAddressErrorCode =
  | "VALIDATION_ERROR"
  | "NOT_FOUND";

export class GuestSavedAddressError extends Error {
  public readonly code: GuestSavedAddressErrorCode;
  public readonly validationErrors?: ValidationError[];

  constructor(
    message: string,
    code: GuestSavedAddressErrorCode,
    validationErrors?: ValidationError[],
  ) {
    super(message);
    this.name = "GuestSavedAddressError";
    this.code = code;
    this.validationErrors = validationErrors;
  }
}

function createSavedAddressId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `addr_${timestamp}${random}`;
}

function normalizeAddressInput(input: AddressInput): AddressInput {
  return {
    label: input.label.trim(),
    category: input.category?.trim() ?? null,
    address: input.address.trim(),
    latitude: input.latitude,
    longitude: input.longitude,
  };
}

function validateGuestAddressInput(input: AddressInput): AddressInput {
  const validation = validateAddressInput(input);
  if (!validation.valid) {
    throw new GuestSavedAddressError(
      "Data alamat tersimpan tidak valid.",
      "VALIDATION_ERROR",
      validation.errors,
    );
  }

  return normalizeAddressInput(input);
}

export function listGuestSavedAddresses(): SavedAddress[] {
  const result = readGuestEnvelope();
  return [...result.envelope.savedAddresses];
}

export function getGuestSavedAddress(
  addressId: string,
): SavedAddress {
  const result = readGuestEnvelope();
  const address = result.envelope.savedAddresses.find(
    (address) => address.id === addressId,
  );

  if (!address) {
    throw new GuestSavedAddressError(
      "Alamat tersimpan tidak ditemukan.",
      "NOT_FOUND",
    );
  }

  return address;
}

export function addGuestSavedAddress(input: AddressInput): SavedAddress {
  const normalized = validateGuestAddressInput(input);
  const result = readGuestEnvelope();
  const now = new Date().toISOString();
  const address: SavedAddress = {
    id: createSavedAddressId(),
    label: normalized.label,
    category: normalized.category,
    address: normalized.address,
    latitude: normalized.latitude,
    longitude: normalized.longitude,
    createdAt: now,
    updatedAt: now,
  };

  writeGuestEnvelope({
    ...result.envelope,
    savedAddresses: [address, ...result.envelope.savedAddresses],
  });

  return address;
}

export function updateGuestSavedAddress(
  addressId: string,
  input: AddressInput,
): SavedAddress {
  const normalized = validateGuestAddressInput(input);
  const result = readGuestEnvelope();
  const existing = result.envelope.savedAddresses.find(
    (address) => address.id === addressId,
  );

  if (!existing) {
    throw new GuestSavedAddressError(
      "Alamat tersimpan tidak ditemukan.",
      "NOT_FOUND",
    );
  }

  const updated: SavedAddress = {
    ...existing,
    label: normalized.label,
    category: normalized.category,
    address: normalized.address,
    latitude: normalized.latitude,
    longitude: normalized.longitude,
    updatedAt: new Date().toISOString(),
  };

  writeGuestEnvelope({
    ...result.envelope,
    savedAddresses: result.envelope.savedAddresses.map((address) =>
      address.id === addressId ? updated : address,
    ),
  });

  return updated;
}

export function deleteGuestSavedAddress(addressId: string): SavedAddress {
  const result = readGuestEnvelope();
  const existing = result.envelope.savedAddresses.find(
    (address) => address.id === addressId,
  );

  if (!existing) {
    throw new GuestSavedAddressError(
      "Alamat tersimpan tidak ditemukan.",
      "NOT_FOUND",
    );
  }

  writeGuestEnvelope({
    ...result.envelope,
    savedAddresses: result.envelope.savedAddresses.filter(
      (address) => address.id !== addressId,
    ),
  });

  return existing;
}
