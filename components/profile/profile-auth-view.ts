import type { AuthSessionStatus } from "@/lib/auth/session-state";

export type ProfileAuthView =
  | "skeleton"
  | "account"
  | "guest"
  | "expired"
  | "error";

export function resolveProfileAuthView(
  status: AuthSessionStatus,
): ProfileAuthView {
  switch (status) {
    case "loading":
    case "authenticated-initializing":
      return "skeleton";
    case "authenticated":
      return "account";
    case "anonymous":
      return "guest";
    case "expired":
      return "expired";
    case "error":
      return "error";
  }
}
