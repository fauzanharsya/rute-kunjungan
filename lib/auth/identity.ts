export interface AuthIdentity {
  userId: string;
  email: string;
  fullName: string;
}

export interface AuthIdentitySource {
  id: string;
  email?: string;
  user_metadata?: Record<string, unknown> | null;
}

function normalizeText(value: unknown, maximumLength: number): string | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim();
  if (normalized.length === 0) return null;
  return normalized.slice(0, maximumLength);
}

export function getFirstName(fullName: unknown): string | null {
  const normalizedName = normalizeText(fullName, 120);
  return normalizedName?.split(/\s+/)[0] ?? null;
}

export function getHomeGreetingName({
  status,
  fullName,
}: {
  status: "authenticated" | "anonymous" | "pending";
  fullName?: unknown;
}): string {
  if (status === "anonymous") return "UMKM";
  if (status === "authenticated") return getFirstName(fullName) ?? "Pengguna";
  return "UMKM";
}

export function getAuthIdentity(user: AuthIdentitySource): AuthIdentity {
  const email = normalizeText(user.email, 255) ?? "";
  const metadataName = normalizeText(user.user_metadata?.full_name, 120);
  const emailName = normalizeText(email.split("@")[0], 120);

  return {
    userId: user.id,
    email,
    fullName: metadataName ?? emailName ?? "Pengguna",
  };
}
