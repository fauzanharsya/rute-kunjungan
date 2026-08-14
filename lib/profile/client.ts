import type { UserProfile } from "@/types/domain";
import { ProfileClientError } from "@/lib/profile/errors";

export interface ProfileUpdateInput {
  fullName: string;
}

export interface AccountProfileAdapter {
  read: (expectedUserId: string) => Promise<UserProfile>;
  update: (
    expectedUserId: string,
    input: ProfileUpdateInput,
  ) => Promise<UserProfile>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function isUserProfile(value: unknown): value is UserProfile {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.fullName === "string" &&
    value.fullName.length > 0 &&
    typeof value.email === "string" &&
    isDateString(value.createdAt) &&
    isDateString(value.updatedAt)
  );
}

async function requestProfile(
  fetcher: typeof fetch,
  expectedUserId: string,
  init?: RequestInit,
): Promise<UserProfile> {
  let response: Response;
  try {
    response = await fetcher("/api/profile", init);
  } catch {
    throw new ProfileClientError(
      "Layanan profil tidak dapat dihubungi.",
      "NETWORK_ERROR",
    );
  }

  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const apiError = isRecord(body) && isRecord(body.error) ? body.error : null;
    throw new ProfileClientError(
      apiError && typeof apiError.message === "string"
        ? apiError.message
        : "Permintaan profil gagal.",
      "API_ERROR",
      response.status,
      apiError && typeof apiError.code === "string"
        ? apiError.code
        : undefined,
    );
  }

  const profile = isRecord(body) && isUserProfile(body.data) ? body.data : null;
  if (!profile || profile.id !== expectedUserId) {
    throw new ProfileClientError(
      "Respons layanan profil tidak valid.",
      "INVALID_RESPONSE",
      response.status,
    );
  }
  return profile;
}

export function createAccountProfileAdapter(
  fetcher: typeof fetch = fetch,
): AccountProfileAdapter {
  return {
    read: (expectedUserId) =>
      requestProfile(fetcher, expectedUserId, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }),
    update: (expectedUserId, input) =>
      requestProfile(fetcher, expectedUserId, {
        method: "PATCH",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ fullName: input.fullName }),
      }),
  };
}
