import type { GuestEnvelope } from "@/lib/guest/types";
import { acknowledgeCacheMutation, getIdentityCacheOwner, invalidateHistoryCache, invalidateIdentityCache, type CacheOwner } from "@/lib/data/identity-cache";
import {
  isGuestImportResult,
  type GuestImportRequest,
  type GuestImportResult,
} from "@/lib/auth/import-guest-contract";

export type { GuestImportResult } from "@/lib/auth/import-guest-contract";

export class GuestImportClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "GuestImportClientError";
  }
}

export function finalizeCommittedGuestImportLocally(
  userId: string,
  recordComplete: (committedUserId: string) => void,
): "recorded" | "local-record-unavailable" {
  try {
    recordComplete(userId);
    return "recorded";
  } catch {
    return "local-record-unavailable";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function importGuestEnvelope(
  expectedUserId: string,
  envelope: GuestEnvelope,
  fetcher: typeof fetch = fetch,
): Promise<GuestImportResult> {
  const owner = getIdentityCacheOwner("account", expectedUserId);
  const invalidate = (currentOwner: CacheOwner | null = owner) => {
    invalidateIdentityCache(currentOwner, "customers");
    invalidateHistoryCache(currentOwner);
  };
  return acknowledgeCacheMutation(
    owner,
    async () => {
      const request: GuestImportRequest = { expectedUserId, envelope };
      const response = await fetcher("/api/auth/import-guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
      const body: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const error = isRecord(body) && isRecord(body.error) ? body.error : null;
        throw new GuestImportClientError(
          error && typeof error.message === "string"
            ? error.message
            : "Gagal mengimpor data tamu.",
          response.status,
          error && typeof error.code === "string" ? error.code : "IMPORT_FAILED",
        );
      }

      if (!isRecord(body) || !isGuestImportResult(body.data)) {
        throw new GuestImportClientError(
          "Respons impor data tamu tidak valid.",
          response.status,
          "INVALID_RESPONSE",
        );
      }

      return body.data;
    },
    () => invalidate(),
    invalidate,
  );
}
