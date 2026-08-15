import type { ApiErrorDetail } from "@/lib/api/response";
import {
  addGuestCustomer,
  deleteGuestCustomer,
  GuestCustomerError,
  getGuestCustomer,
  listGuestCustomers,
  updateGuestCustomer,
} from "@/lib/guest/customers";
import type { CustomerInput } from "@/lib/validation/domain";
import type { Customer } from "@/types/domain";
import {
  parseAccountCustomer,
  parseAccountCustomerList,
} from "./validation";

export type CustomerMode = "guest" | "account";

export interface CustomerAdapter {
  list: () => Promise<Customer[]>;
  create: (input: CustomerInput) => Promise<Customer>;
  update: (customerId: string, input: CustomerInput) => Promise<Customer>;
  delete: (customerId: string) => Promise<Customer>;
}

export type CustomerClientErrorCode =
  | "API_ERROR"
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR";

export class CustomerClientError extends Error {
  public readonly code: CustomerClientErrorCode;
  public readonly apiCode?: string;
  public readonly status?: number;
  public readonly details?: Record<string, unknown> | ApiErrorDetail[];

  constructor(
    message: string,
    code: CustomerClientErrorCode,
    options?: {
      apiCode?: string;
      status?: number;
      details?: Record<string, unknown> | ApiErrorDetail[];
      cause?: unknown;
    },
  ) {
    super(message, { cause: options?.cause });
    this.name = "CustomerClientError";
    this.code = code;
    this.apiCode = options?.apiCode;
    this.status = options?.status;
    this.details = options?.details;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

async function requestData<T>(
  fetcher: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  parseData: (value: unknown) => T | null,
): Promise<T> {
  let response: Response;
  try {
    response = await fetcher(input, init);
  } catch (error) {
    throw new CustomerClientError(
      error instanceof Error ? error.message : "Jaringan pelanggan tidak tersedia.",
      "NETWORK_ERROR",
      { cause: error },
    );
  }

  let body: unknown;
  try {
    body = (await response.json()) as unknown;
  } catch (error) {
    throw new CustomerClientError(
      "Respons layanan pelanggan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status, cause: error },
    );
  }

  if (!response.ok) {
    const apiError = isRecord(body) && isRecord(body.error) ? body.error : null;
    throw new CustomerClientError(
      apiError && typeof apiError.message === "string"
        ? apiError.message
        : "Permintaan pelanggan gagal.",
      "API_ERROR",
      {
        apiCode:
          apiError && typeof apiError.code === "string"
            ? apiError.code
            : undefined,
        status: response.status,
        details: apiError ? parseErrorDetails(apiError.details) : undefined,
      },
    );
  }

  if (!isRecord(body) || !("data" in body)) {
    throw new CustomerClientError(
      "Respons layanan pelanggan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }

  const data = parseData(body.data);
  if (data === null) {
    throw new CustomerClientError(
      "Data pelanggan dari layanan tidak valid.",
      "INVALID_RESPONSE",
      { status: response.status },
    );
  }
  return data;
}

export function createGuestCustomerAdapter(): CustomerAdapter {
  return {
    list: async () => listGuestCustomers(),
    create: async (input) => addGuestCustomer(input),
    update: async (customerId, input) =>
      updateGuestCustomer(customerId, input),
    delete: async (customerId) => {
      const customer = getGuestCustomer(customerId);
      if (!customer) {
        throw new GuestCustomerError("Pelanggan tidak ditemukan.", "NOT_FOUND");
      }
      deleteGuestCustomer(customerId);
      return customer;
    },
  };
}

export function createAccountCustomerAdapter(
  userId: string,
  fetcher: typeof fetch = fetch,
): CustomerAdapter {
  const parseCustomer = (value: unknown) => parseAccountCustomer(value, userId);
  const parseList = (value: unknown) =>
    parseAccountCustomerList(value, userId);

  return {
    list: () => requestData(fetcher, "/api/customers", undefined, parseList),
    create: (input) =>
      requestData(
        fetcher,
        "/api/customers",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        parseCustomer,
      ),
    update: (customerId, input) =>
      requestData(
        fetcher,
        `/api/customers/${encodeURIComponent(customerId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        },
        parseCustomer,
      ),
    delete: (customerId) =>
      requestData(
        fetcher,
        `/api/customers/${encodeURIComponent(customerId)}`,
        { method: "DELETE" },
        parseCustomer,
      ),
  };
}
