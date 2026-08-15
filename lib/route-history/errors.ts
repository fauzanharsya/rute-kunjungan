import type { ApiErrorDetail } from "@/lib/api/response";

export type RouteHistoryClientErrorCode =
  | "API_ERROR"
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR"
  | "NOT_FOUND";

export class RouteHistoryClientError extends Error {
  public readonly code: RouteHistoryClientErrorCode;
  public readonly apiCode?: string;
  public readonly status?: number;
  public readonly details?: Record<string, unknown> | ApiErrorDetail[];

  constructor(
    message: string,
    code: RouteHistoryClientErrorCode,
    options?: {
      apiCode?: string;
      status?: number;
      details?: Record<string, unknown> | ApiErrorDetail[];
      cause?: unknown;
    },
  ) {
    super(message, { cause: options?.cause });
    this.name = "RouteHistoryClientError";
    this.code = code;
    this.apiCode = options?.apiCode;
    this.status = options?.status;
    this.details = options?.details;
  }
}
