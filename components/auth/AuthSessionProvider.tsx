"use client";

import * as React from "react";
import { clearGuestIdentityCache, setVerifiedAccountCacheOwner } from "@/lib/data/identity-cache";
import type { User } from "@supabase/supabase-js";

import {
  createSupabaseBrowserClient,
  getCurrentSession,
  signOutLocal as endLocalSession,
} from "@/lib/auth/client";
import { clearGuestMode, readGuestMode, writeGuestMode } from "@/lib/guest/store";
import type { UserProfile } from "@/types/domain";
import {
  resolveMissingIdentityStatus,
  resolveSignedOutStatus,
  getAuthSignOutFailureMessage,
  type AuthSessionStatus,
} from "@/lib/auth/session-state";
import {
  persistGuestModeBestEffort,
  prepareContinueAsGuest,
} from "@/lib/auth/guest-transition";
import { verifyCurrentAuthUser } from "@/lib/auth/user-verification";
import {
  canPreserveAuthReadyStateAfterVerification,
  classifyAuthBootstrapEvent,
  resolveInitialAuthBootstrapDecision,
  resolveAuthReconcileStartPolicy,
  shouldApplyAuthReconcileResult,
  type InitialAuthEventEvidence,
  type InitialAuthLocalEvidence,
} from "@/lib/auth/reconcile-policy";

export type { AuthSessionStatus } from "@/lib/auth/session-state";

export interface AuthSessionContextValue {
  status: AuthSessionStatus;
  user: User | null;
  profile: UserProfile | null;
  error: string | null;
  refresh: () => Promise<void>;
  signOutLocal: () => Promise<void>;
  continueAsGuest: () => Promise<void>;
}

const AuthSessionContext = React.createContext<AuthSessionContextValue | null>(
  null,
);

function hasAccountIntent(): boolean {
  try {
    return readGuestMode() === "account";
  } catch {
    return false;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseProfile(value: unknown): UserProfile | null {
  if (!isRecord(value)) return null;
  return typeof value.id === "string" &&
    typeof value.fullName === "string" &&
    typeof value.email === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
    ? {
        id: value.id,
        fullName: value.fullName,
        email: value.email,
        createdAt: value.createdAt,
        updatedAt: value.updatedAt,
      }
    : null;
}

export function resolveReconcileIdentityStatus({
  userError,
  hasUser,
  accountExpected,
  accountIntent,
}: {
  userError: boolean;
  hasUser: boolean;
  accountExpected: boolean;
  accountIntent: boolean;
}): AuthSessionStatus | null {
  if (userError) return "error";
  if (hasUser) return null;
  return resolveMissingIdentityStatus({ accountExpected, accountIntent });
}

export function AuthSessionProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthSessionStatus>("loading");
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const generationRef = React.useRef(0);
  const statusRef = React.useRef<AuthSessionStatus>("loading");
  const userIdRef = React.useRef<string | null>(null);
  const profileIdRef = React.useRef<string | null>(null);
  const explicitSignOutRef = React.useRef(false);
  const explicitTransitionFailedRef = React.useRef(false);

  const updateStatus = React.useCallback((next: AuthSessionStatus) => {
    setVerifiedAccountCacheOwner(next === "authenticated" ? userIdRef.current : null);
    statusRef.current = next;
    setStatus(next);
  }, []);

  const clearAccountState = React.useCallback(() => {
    setVerifiedAccountCacheOwner(null);
    if (userIdRef.current !== null) clearGuestIdentityCache();
    userIdRef.current = null;
    profileIdRef.current = null;
    setUser(null);
    setProfile(null);
  }, []);

  const updateVerifiedUser = React.useCallback((nextUser: User) => {
    userIdRef.current = nextUser.id;
    setUser(nextUser);
  }, []);

  const updateVerifiedProfile = React.useCallback((nextProfile: UserProfile) => {
    profileIdRef.current = nextProfile.id;
    setProfile(nextProfile);
  }, []);

  const invalidatePendingWork = React.useCallback(() => {
    generationRef.current += 1;
  }, []);

  const reconcile = React.useCallback(
    async ({
      accountExpected,
      sessionUserId,
    }: {
      accountExpected: boolean;
      sessionUserId?: string | null;
    }): Promise<void> => {
      if (explicitSignOutRef.current) return;
      const generation = ++generationRef.current;
      const accountIntent = hasAccountIntent();
      const startPolicy = resolveAuthReconcileStartPolicy({
        status: statusRef.current,
        currentUserId: userIdRef.current,
        currentProfileId: profileIdRef.current,
        accountExpected,
        accountIntent,
        sessionUserId,
      });
      if (startPolicy.clearAccountState) clearAccountState();
      if (startPolicy.statusBeforeVerification !== statusRef.current) {
        updateStatus(startPolicy.statusBeforeVerification);
      }
      setError(null);
      if (!startPolicy.verifyUserRemotely) return;

      const supabase = createSupabaseBrowserClient();
      const verification = await verifyCurrentAuthUser(() =>
        supabase.auth.getUser(),
      );
      if (!shouldApplyAuthReconcileResult(generation, generationRef.current)) return;

      const verifiedUser = verification.user;
      const identityFailureStatus = resolveReconcileIdentityStatus({
        userError: verification.failed,
        hasUser: verifiedUser !== null,
        accountExpected,
        accountIntent,
      });
      if (identityFailureStatus) {
        clearAccountState();
        updateStatus(identityFailureStatus);
        if (identityFailureStatus === "error") {
          setError("Sesi akun belum dapat diverifikasi. Silakan coba lagi.");
        } else if (identityFailureStatus === "expired") {
          setError("Sesi berakhir. Silakan masuk kembali atau lanjutkan sebagai tamu.");
        }
        return;
      }
      if (!verifiedUser) return;

      const canKeepReadyState = canPreserveAuthReadyStateAfterVerification({
        startPolicy,
        currentUserId: userIdRef.current,
        currentProfileId: profileIdRef.current,
        verifiedUserId: verifiedUser.id,
      });
      if (!canKeepReadyState) {
        clearAccountState();
        updateStatus("authenticated-initializing");
      }
      updateVerifiedUser(verifiedUser);

      try {
        const response = await fetch("/api/profile", {
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const body: unknown = await response.json().catch(() => null);
        if (!shouldApplyAuthReconcileResult(generation, generationRef.current)) return;

        if (response.status === 401) {
          clearAccountState();
          updateStatus("expired");
          setError("Sesi berakhir. Silakan masuk kembali.");
          return;
        }

        const nextProfile =
          isRecord(body) && "data" in body ? parseProfile(body.data) : null;
        if (!response.ok || !nextProfile || nextProfile.id !== verifiedUser.id) {
          clearAccountState();
          updateStatus("error");
          setError("Profil akun belum dapat disiapkan.");
          return;
        }

        updateVerifiedProfile(nextProfile);
        try {
          writeGuestMode("account");
        } catch {
        }
        updateStatus("authenticated");
        explicitTransitionFailedRef.current = false;
      } catch {
        if (!shouldApplyAuthReconcileResult(generation, generationRef.current)) return;
        clearAccountState();
        updateStatus("error");
        setError("Profil akun belum dapat disiapkan.");
      }
    },
    [
      clearAccountState,
      updateStatus,
      updateVerifiedProfile,
      updateVerifiedUser,
    ],
  );

  React.useEffect(() => {
    let active = true;
    let initialBootstrapResolved = false;
    let localEvidence: InitialAuthLocalEvidence = { state: "pending" };
    let eventEvidence: InitialAuthEventEvidence = { state: "pending" };

    const resolveInitialBootstrap = () => {
      if (!active || initialBootstrapResolved) return;
      const decision = resolveInitialAuthBootstrapDecision({
        local: localEvidence,
        event: eventEvidence,
      });
      if (decision.type === "wait") return;
      initialBootstrapResolved = true;
      if (decision.type === "error") {
        ++generationRef.current;
        clearAccountState();
        updateStatus("error");
        setError("Sesi lokal belum dapat dibaca. Silakan coba lagi.");
        return;
      }
      if (decision.type === "account") {
        queueMicrotask(() => {
          if (active) {
            void reconcile({
              accountExpected: true,
              sessionUserId: decision.sessionUserId,
            });
          }
        });
        return;
      }
      queueMicrotask(() => {
        if (active) {
          void reconcile({ accountExpected: false, sessionUserId: null });
        }
      });
    };

    const supabase = createSupabaseBrowserClient();
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;

      const eventClassification = classifyAuthBootstrapEvent(
        event,
        initialBootstrapResolved,
      );
      if (eventClassification === "initial-evidence") {
        eventEvidence = {
          state: "resolved",
          sessionUserId: session?.user.id ?? null,
        };
        resolveInitialBootstrap();
        return;
      }
      if (eventClassification === "ignore-delayed-initial") return;

      if (event === "SIGNED_OUT") {
        clearGuestIdentityCache();
        ++generationRef.current;
        clearAccountState();
        if (explicitTransitionFailedRef.current) {
          updateStatus("error");
          return;
        }
        const explicit = explicitSignOutRef.current;
        const nextStatus = resolveSignedOutStatus({
          previousStatus: statusRef.current,
          explicit,
          accountIntent: hasAccountIntent(),
        });
        if (explicit) {
          setError(null);
        } else if (nextStatus === "expired") {
          setError("Sesi berakhir. Silakan masuk kembali atau lanjutkan sebagai tamu.");
        }
        updateStatus(explicit ? "authenticated-initializing" : nextStatus);
        return;
      }

      const accountExpected = session !== null;
      queueMicrotask(() => {
        if (active) {
          void reconcile({
            accountExpected,
            sessionUserId: session?.user.id ?? null,
          });
        }
      });
    });

    void getCurrentSession().then(
      ({ session, error: sessionError }) => {
        if (!active || initialBootstrapResolved) return;
        localEvidence = sessionError
          ? { state: "error" }
          : {
              state: "resolved",
              sessionUserId: session?.user.id ?? null,
            };
        resolveInitialBootstrap();
      },
      () => {
        if (!active || initialBootstrapResolved) return;
        localEvidence = { state: "error" };
        resolveInitialBootstrap();
      },
    );

    return () => {
      active = false;
      invalidatePendingWork();
      data.subscription.unsubscribe();
    };
  }, [clearAccountState, invalidatePendingWork, reconcile, updateStatus]);

  const refresh = React.useCallback(
    () =>
      reconcile({ accountExpected: statusRef.current !== "anonymous" }),
    [reconcile],
  );

  const signOutLocal = React.useCallback(async () => {
    setVerifiedAccountCacheOwner(null);
    clearGuestIdentityCache();
    explicitSignOutRef.current = true;
    explicitTransitionFailedRef.current = false;
    ++generationRef.current;
    updateStatus("authenticated-initializing");
    try {
      await endLocalSession();
      clearGuestMode();
    } catch (signOutError) {
      explicitSignOutRef.current = false;
      explicitTransitionFailedRef.current = true;
      ++generationRef.current;
      updateStatus("error");
      setError(getAuthSignOutFailureMessage(signOutError));
      throw new Error(getAuthSignOutFailureMessage(signOutError));
    }
    explicitSignOutRef.current = false;
    ++generationRef.current;
    clearAccountState();
    updateStatus("anonymous");
    setError(null);
  }, [clearAccountState, updateStatus]);

  const continueAsGuest = React.useCallback(async () => {
    setVerifiedAccountCacheOwner(null);
    clearGuestIdentityCache();
    explicitSignOutRef.current = true;
    explicitTransitionFailedRef.current = false;
    ++generationRef.current;
    updateStatus("authenticated-initializing");
    try {
      await prepareContinueAsGuest({
        getSession: getCurrentSession,
        signOut: endLocalSession,
      });
    } catch (transitionError) {
      explicitSignOutRef.current = false;
      explicitTransitionFailedRef.current = true;
      updateStatus("error");
      setError("Tidak dapat beralih ke mode tamu.");
      throw transitionError;
    }
    persistGuestModeBestEffort(() => writeGuestMode("guest"));
    explicitSignOutRef.current = false;
    ++generationRef.current;
    clearAccountState();
    updateStatus("anonymous");
    setError(null);
  }, [clearAccountState, updateStatus]);

  const value = React.useMemo<AuthSessionContextValue>(
    () => ({
      status,
      user,
      profile,
      error,
      refresh,
      signOutLocal,
      continueAsGuest,
    }),
    [status, user, profile, error, refresh, signOutLocal, continueAsGuest],
  );

  return (
    <AuthSessionContext.Provider value={value}>
      {children}
    </AuthSessionContext.Provider>
  );
}

export function useAuthSession(): AuthSessionContextValue {
  const context = React.useContext(AuthSessionContext);
  if (!context) {
    throw new Error("useAuthSession harus digunakan di dalam AuthSessionProvider.");
  }
  return context;
}
