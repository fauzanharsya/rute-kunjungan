import type { Session } from "@supabase/supabase-js";

export interface GuestTransitionDependencies {
  getSession: () => Promise<{ session: Session | null; error: Error | null }>;
  signOut: () => Promise<void>;
}

export type GuestTransitionResult = "already_anonymous" | "signed_out";

export function persistGuestModeBestEffort(
  persist: () => void,
): "persisted" | "unavailable" {
  try {
    persist();
    return "persisted";
  } catch {
    return "unavailable";
  }
}

export async function prepareContinueAsGuest(
  dependencies: GuestTransitionDependencies,
): Promise<GuestTransitionResult> {
  const { session, error } = await dependencies.getSession();
  if (error) throw error;
  if (!session) return "already_anonymous";
  await dependencies.signOut();
  return "signed_out";
}
