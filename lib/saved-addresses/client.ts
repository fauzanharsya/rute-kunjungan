import type { ApiErrorDetail } from "@/lib/api/response";
import type { AddressInput } from "@/lib/validation/domain";
import type { SavedAddress } from "@/types/domain";
import {
  addGuestSavedAddress,
  deleteGuestSavedAddress,
  listGuestSavedAddresses,
  updateGuestSavedAddress,
} from "@/lib/guest/addresses";

export type SavedAddressMode = "guest" | "account";

export interface SavedAddressAdapter {
  list: () => Promise<SavedAddress[]>;
  add: (input: AddressInput) => Promise<SavedAddress>;
  update: (
    addressId: string,
    input: AddressInput,
  ) => Promise<SavedAddress>;
  delete: (addressId: string) => Promise<SavedAddress>;
}

export interface SavedAddressAdapters {
  guest: SavedAddressAdapter;
  account: SavedAddressAdapter;
}

export type SavedAddressClientErrorCode =
  | "API_ERROR"
  | "INVALID_RESPONSE";

export class SavedAddressClientError extends Error {
  public readonly code: SavedAddressClientErrorCode;
  public readonly apiCode?: string;
  public readonly status?: number;
  public readonly details?: Record<string, unknown> | ApiErrorDetail[];

  constructor(
    message: string,
    code: SavedAddressClientErrorCode,
    options?: {
      apiCode?: string;
      status?: number;
      details?: Record<string, unknown> | ApiErrorDetail[];
    },
  ) {
    super(message);
    this.name = "SavedAddressClientError";
    this.code = code;
    this.apiCode = options?.apiCode;
    this.status = options?.status;
    this.details = options?.details;
  }
}

export function selectSavedAddressAdapter(
  mode: SavedAddressMode,
  adapters: SavedAddressAdapters,
): SavedAddressAdapter {
  return mode === "guest" ? adapters.guest : adapters.account;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isValidDate(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isValidCoordinate(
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

export function isSavedAddress(value: unknown): value is SavedAddress {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.userId === "string" &&
    value.userId.length > 0 &&
    typeof value.label === "string" &&
    value.label.length > 0 &&
    (value.category === undefined ||
      value.category === null ||
      typeof value.category === "string") &&
    typeof value.address === "string" &&
    value.address.length > 0 &&
    isValidCoordinate(value.latitude, -90, 90) &&
    isValidCoordinate(value.longitude, -180, 180) &&
    isValidDate(value.createdAt) &&
    isValidDate(value.updatedAt)
  );
}

function parseErrorDetails(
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

async function readResponseBody(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown;
  } catch {
    throw new SavedAddressClientError(
      "Respons layanan alamat tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }
}

async function requestData<T>(
  fetcher: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  parseData: (value: unknown) => T | null,
): Promise<T> {
  const response = await fetcher(input, init);
  const body = await readResponseBody(response);

  if (!response.ok) {
    if (isRecord(body) && isRecord(body.error)) {
      throw new SavedAddressClientError(
        typeof body.error.message === "string"
          ? body.error.message
          : "Permintaan alamat gagal.",
        "API_ERROR",
        {
          apiCode:
            typeof body.error.code === "string" ? body.error.code : undefined,
          status: response.status,
          details: parseErrorDetails(body.error.details),
        },
      );
    }

    throw new SavedAddressClientError(
      "Permintaan alamat gagal.",
      "API_ERROR",
      { status: response.status },
    );
  }

  if (!isRecord(body) || !("data" in body)) {
    throw new SavedAddressClientError(
      "Respons layanan alamat tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }

  const parsed = parseData(body.data);
  if (parsed === null) {
    throw new SavedAddressClientError(
      "Data alamat dari layanan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }

  return parsed;
}

function parseAddress(value: unknown): SavedAddress | null {
  return isSavedAddress(value) ? value : null;
}

function parseAddressList(value: unknown): SavedAddress[] | null {
  return Array.isArray(value) && value.every(isSavedAddress) ? value : null;
}

export function createGuestSavedAddressAdapter(): SavedAddressAdapter {
  return {
    list: async () => listGuestSavedAddresses(),
    add: async (input) => addGuestSavedAddress(input),
    update: async (addressId, input) =>
      updateGuestSavedAddress(addressId, input),
    delete: async (addressId) => deleteGuestSavedAddress(addressId),
  };
}

export function createAccountSavedAddressAdapter(
  fetcher: typeof fetch = fetch,
): SavedAddressAdapter {
  return {
    list: () =>
      requestData(fetcher, "/api/addresses", undefined, parseAddressList),
    add: (input) =>
      requestData(
        fetcher,
        "/api/addresses",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        parseAddress,
      ),
    update: (addressId, input) =>
      requestData(
        fetcher,
        `/api/addresses/${encodeURIComponent(addressId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        parseAddress,
      ),
    delete: (addressId) =>
      requestData(
        fetcher,
        `/api/addresses/${encodeURIComponent(addressId)}`,
        { method: "DELETE" },
        parseAddress,
      ),
  };
}
