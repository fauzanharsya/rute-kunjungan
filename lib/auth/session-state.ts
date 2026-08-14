export type AuthSessionStatus =
  | "loading"
  | "authenticated-initializing"
  | "authenticated"
  | "anonymous"
  | "expired"
  | "error";

export function resolveMissingIdentityStatus({
  accountExpected,
  accountIntent,
}: {
  accountExpected: boolean;
  accountIntent: boolean;
}): AuthSessionStatus {
  return accountExpected || accountIntent ? "expired" : "anonymous";
}

export function resolveSignedOutStatus({
  previousStatus,
  explicit,
  accountIntent,
}: {
  previousStatus: AuthSessionStatus;
  explicit: boolean;
  accountIntent: boolean;
}): AuthSessionStatus {
  if (explicit) return "anonymous";
  if (
    previousStatus === "authenticated" ||
    previousStatus === "authenticated-initializing"
  ) {
    return "expired";
  }
  return accountIntent ? "expired" : "anonymous";
}

export function getAuthSignOutFailureMessage(error: unknown): string {
  void error;
  return "Gagal mengakhiri sesi. Silakan coba lagi.";
}
