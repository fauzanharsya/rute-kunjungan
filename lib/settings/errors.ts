import type { ApiErrorDetail } from "@/lib/api/response";

export type VehicleFuelSettingsErrorCode =
  | "API_ERROR"
  | "INVALID_RESPONSE"
  | "NETWORK_ERROR"
  | "VALIDATION_ERROR";

export class VehicleFuelSettingsError extends Error {
  public readonly code: VehicleFuelSettingsErrorCode;
  public readonly apiCode?: string;
  public readonly status?: number;
  public readonly details?: Record<string, unknown> | ApiErrorDetail[];

  constructor(
    message: string,
    code: VehicleFuelSettingsErrorCode,
    options?: {
      apiCode?: string;
      status?: number;
      details?: Record<string, unknown> | ApiErrorDetail[];
      cause?: unknown;
    },
  ) {
    super(message, { cause: options?.cause });
    this.name = "VehicleFuelSettingsError";
    this.code = code;
    this.apiCode = options?.apiCode;
    this.status = options?.status;
    this.details = options?.details;
  }
}
