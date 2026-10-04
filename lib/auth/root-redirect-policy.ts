import type { AuthSessionStatus } from "@/lib/auth/session-state";

export type RootModeEvidence =
  | { state: "pending" }
  | { state: "unavailable" }
  | { state: "resolved"; mode: unknown };

export type RootEntryDecision = "wait" | "welcome" | "home";

export function resolveRootEntryDecision({
  status,
  userId,
  profileId,
  mode,
}: {
  status: AuthSessionStatus;
  userId: string | null;
  profileId: string | null;
  mode: RootModeEvidence;
}): RootEntryDecision {
  if (status === "loading" || status === "authenticated-initializing") {
    return "wait";
  }
  if (status === "authenticated") {
    return userId && profileId === userId ? "home" : "welcome";
  }
  if (status !== "anonymous" || userId !== null || profileId !== null) {
    return "welcome";
  }
  if (mode.state === "pending") return "wait";
  return mode.state === "resolved" && mode.mode === "guest" ? "home" : "welcome";
}
