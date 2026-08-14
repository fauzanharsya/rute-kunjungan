import type { UserProfile } from "@/types/domain";
import type {
  AccountProfileAdapter,
  ProfileUpdateInput,
} from "@/lib/profile/client";
import { ProfileModeError } from "@/lib/profile/errors";

export type ProfileMode = "guest" | "account";

export interface ProfileSourceContext {
  mode: ProfileMode | null;
  userId: string | null;
}

export function resolveProfileBootstrap(
  context: ProfileSourceContext,
  bootstrap: UserProfile | null,
): UserProfile | null {
  return context.mode === "account" &&
    context.userId !== null &&
    bootstrap?.id === context.userId
    ? bootstrap
    : null;
}

export async function readProfileForContext(
  context: ProfileSourceContext,
  adapter: AccountProfileAdapter,
): Promise<UserProfile | null> {
  if (context.mode === "guest") return null;
  if (context.mode !== "account" || !context.userId) {
    throw new ProfileModeError();
  }
  return adapter.read(context.userId);
}

export async function updateProfileForContext(
  context: ProfileSourceContext,
  input: ProfileUpdateInput,
  adapter: AccountProfileAdapter,
): Promise<UserProfile> {
  if (context.mode !== "account" || !context.userId) {
    throw new ProfileModeError();
  }
  return adapter.update(context.userId, input);
}
