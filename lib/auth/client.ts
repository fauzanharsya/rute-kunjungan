import { createBrowserClient } from "@supabase/ssr";
import type { User, Session } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { resolveAuthCallbackRedirect } from "@/lib/auth/callback";
import {
  buildPasswordRecoveryRedirectUrl,
  sanitizePasswordRecoveryError,
  validatePasswordRecoveryEmail,
  validateRecoveredPassword,
  type PasswordRecoveryError,
  type RecoveredPasswordInput,
} from "@/lib/auth/password-recovery";

let browserClient: ReturnType<typeof createBrowserClient> | null = null;

export function createSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  browserClient = createBrowserClient(
    env.supabaseUrl,
    env.supabaseAnonKey,
  );
  return browserClient;
}

export interface PasswordResetEmailAuthClient {
  resetPasswordForEmail: (
    email: string,
    options: { redirectTo: string },
  ) => Promise<{ error: unknown }>;
}

export interface RecoveredPasswordAuthClient {
  updateUser: (attributes: { password: string }) => Promise<{ error: unknown }>;
}

export interface PasswordRecoveryCompletionAuthClient
  extends RecoveredPasswordAuthClient {
  signOut: (options: { scope: "global" }) => Promise<{ error: unknown }>;
}

export type PasswordRecoveryOperationResult =
  | { ok: true }
  | { ok: false; error: PasswordRecoveryError };

export type PasswordRecoveryCompletionResult =
  | { ok: true; passwordUpdated: true; signedOut: true }
  | {
      ok: false;
      passwordUpdated: boolean;
      signedOut: false;
      error: PasswordRecoveryError;
    };

export interface GoogleSignInAuthClient {
  signInWithOAuth: (credentials: {
    provider: "google";
    options: { redirectTo: string };
  }) => Promise<{ error: unknown }>;
}

export interface GoogleSignInOptions {
  next?: string | null;
  origin?: string;
  authClient?: GoogleSignInAuthClient;
}

export interface PasswordResetRequestOptions {
  origin?: string;
  authClient?: PasswordResetEmailAuthClient;
}

export interface RecoveredPasswordUpdateOptions {
  authClient?: RecoveredPasswordAuthClient;
}

export interface PasswordRecoveryCompletionOptions {
  authClient?: PasswordRecoveryCompletionAuthClient;
}

function browserOrigin(): string {
  if (typeof window === "undefined") {
    throw new Error("Browser origin is unavailable");
  }
  return window.location.origin;
}

export async function requestPasswordReset(
  email: string,
  options: PasswordResetRequestOptions = {},
): Promise<PasswordRecoveryOperationResult> {
  const validation = validatePasswordRecoveryEmail(email);
  if (!validation.ok) return validation;

  try {
    const authClient =
      options.authClient ?? createSupabaseBrowserClient().auth;
    const redirectTo = buildPasswordRecoveryRedirectUrl(
      options.origin ?? browserOrigin(),
    );
    const { error } = await authClient.resetPasswordForEmail(
      validation.value.email,
      { redirectTo },
    );
    if (error) {
      return {
        ok: false,
        error: sanitizePasswordRecoveryError(error, "request"),
      };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: sanitizePasswordRecoveryError(error, "request"),
    };
  }
}

export async function updateRecoveredPassword(
  password: string,
  options: RecoveredPasswordUpdateOptions = {},
): Promise<PasswordRecoveryOperationResult> {
  const validation = validateRecoveredPassword({
    password,
    confirmPassword: password,
  });
  if (!validation.ok) return validation;

  try {
    const authClient =
      options.authClient ?? createSupabaseBrowserClient().auth;
    const { error } = await authClient.updateUser({
      password: validation.value.password,
    });
    if (error) {
      return {
        ok: false,
        error: sanitizePasswordRecoveryError(error, "update"),
      };
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: sanitizePasswordRecoveryError(error, "update"),
    };
  }
}

export async function completePasswordRecovery(
  input: RecoveredPasswordInput,
  options: PasswordRecoveryCompletionOptions = {},
): Promise<PasswordRecoveryCompletionResult> {
  const validation = validateRecoveredPassword(input);
  if (!validation.ok) {
    return {
      ok: false,
      passwordUpdated: false,
      signedOut: false,
      error: validation.error,
    };
  }

  let authClient: PasswordRecoveryCompletionAuthClient;
  try {
    authClient = options.authClient ?? createSupabaseBrowserClient().auth;
  } catch (error) {
    return {
      ok: false,
      passwordUpdated: false,
      signedOut: false,
      error: sanitizePasswordRecoveryError(error, "update"),
    };
  }
  const updateResult = await updateRecoveredPassword(
    validation.value.password,
    { authClient },
  );
  if (!updateResult.ok) {
    return {
      ok: false,
      passwordUpdated: false,
      signedOut: false,
      error: updateResult.error,
    };
  }

  try {
    const { error } = await authClient.signOut({ scope: "global" });
    if (error) {
      return {
        ok: false,
        passwordUpdated: true,
        signedOut: false,
        error: sanitizePasswordRecoveryError(error, "sign-out"),
      };
    }
    cleanupGuestAuthArtifacts();
    return { ok: true, passwordUpdated: true, signedOut: true };
  } catch (error) {
    return {
      ok: false,
      passwordUpdated: true,
      signedOut: false,
      error: sanitizePasswordRecoveryError(error, "sign-out"),
    };
  }
}

export async function signInWithGoogle(
  options: GoogleSignInOptions = {},
): Promise<{ error: unknown }> {
  const origin = options.origin ?? browserOrigin();
  const callback = new URL("/auth/callback", origin);
  const next = options.next;
  if (next && resolveAuthCallbackRedirect(next) === next) {
    callback.searchParams.set("next", next);
  }
  const redirectTo = callback.toString();
  const authClient =
    options.authClient ?? createSupabaseBrowserClient().auth;
  const { error } = await authClient.signInWithOAuth({
    provider: "google",
    options: { redirectTo },
  });
  return { error };
}

export async function signInWithPassword(email: string, password: string) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  return { data, error };
}

export async function signUp(email: string, password: string, fullName?: string) {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: fullName
      ? {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        }
      : { emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  return { data, error };
}

export async function signOut(): Promise<void> {
  return signOutLocal();
}

export async function signOutLocal(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) {
    const { data } = await supabase.auth.getSession();
    if (data.session) throw error;
  }
  cleanupGuestAuthArtifacts();
}

export async function getCurrentSession(): Promise<{
  session: Session | null;
  error: Error | null;
}> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getSession();
  return { session: data.session, error };
}

export async function getCurrentUser(): Promise<User | null> {
  const supabase = createSupabaseBrowserClient();
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user;
}

export async function cleanupSession(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw error;
}

function cleanupGuestAuthArtifacts(): void {
  try {
    if (typeof localStorage !== "undefined") {
      const guestKey = "rutekunjungan.mode.v1";
      const stored = localStorage.getItem(guestKey);
      if (stored === "account") {
        localStorage.removeItem(guestKey);
      }
    }
  } catch {
  }
}
