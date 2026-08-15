"use client";

import * as React from "react";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import {
  createAccountProfileAdapter,
  type ProfileUpdateInput,
} from "@/lib/profile/client";
import { ProfileModeError } from "@/lib/profile/errors";
import {
  assertProfileOperationContextCurrent,
  isProfileOperationContextCurrent,
  runProfileOperation,
  type ProfileOperationContext,
} from "@/lib/profile/operation-context";
import {
  readProfileForContext,
  resolveProfileBootstrap,
  updateProfileForContext,
  type ProfileMode,
} from "@/lib/profile/source";
import type { UserProfile } from "@/types/domain";

export { ProfileStaleOperationError } from "@/lib/profile/errors";
export type { ProfileUpdateInput } from "@/lib/profile/client";

export interface UseProfileDataReturn {
  mode: ProfileMode | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  update: (input: ProfileUpdateInput) => Promise<UserProfile>;
}

const accountAdapter = createAccountProfileAdapter();

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Operasi profil gagal.";
}

export function useProfileData(): UseProfileDataReturn {
  const auth = useAuthSession();
  const mode: ProfileMode | null =
    auth.status === "authenticated"
      ? "account"
      : auth.status === "anonymous"
        ? "guest"
        : null;
  const userId = mode === "account" ? (auth.user?.id ?? null) : null;
  const renderEpoch = React.useMemo(() => ({ mode, userId }), [mode, userId]);
  const modeRef = React.useRef<ProfileMode | null>(null);
  const userIdRef = React.useRef<string | null>(null);
  const generationRef = React.useRef(0);
  const requestSequenceRef = React.useRef(0);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [loadedEpoch, setLoadedEpoch] = React.useState(renderEpoch);

  const getCurrentContext = React.useCallback(
    (): ProfileOperationContext => ({
      mode: modeRef.current,
      userId: userIdRef.current,
      generation: generationRef.current,
    }),
    [],
  );

  React.useLayoutEffect(() => {
    generationRef.current += 1;
    modeRef.current = mode;
    userIdRef.current = userId;
    return () => {
      generationRef.current += 1;
      modeRef.current = null;
      userIdRef.current = null;
    };
  }, [mode, userId]);

  const getAccountContext = React.useCallback((): ProfileOperationContext => {
    if (mode !== "account" || !userId) throw new ProfileModeError();
    const context = {
      mode,
      userId,
      generation: generationRef.current,
    };
    assertProfileOperationContextCurrent(context, getCurrentContext());
    return context;
  }, [mode, userId, getCurrentContext]);

  const refresh = React.useCallback(async (): Promise<void> => {
    requestSequenceRef.current += 1;
    const requestSequence = requestSequenceRef.current;
    if (mode === "guest") {
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }

    const context = getAccountContext();
    setLoading(true);
    setError(null);
    try {
      const next = await runProfileOperation(context, getCurrentContext, () =>
        readProfileForContext(context, accountAdapter),
      );
      if (requestSequence === requestSequenceRef.current) setProfile(next);
    } catch (operationError) {
      if (
        requestSequence === requestSequenceRef.current &&
        isProfileOperationContextCurrent(context, getCurrentContext())
      ) {
        setError(getErrorMessage(operationError));
      }
      throw operationError;
    } finally {
      if (
        requestSequence === requestSequenceRef.current &&
        isProfileOperationContextCurrent(context, getCurrentContext())
      ) {
        setLoading(false);
      }
    }
  }, [mode, getAccountContext, getCurrentContext]);

  React.useEffect(() => {
    const context = getCurrentContext();
    requestSequenceRef.current += 1;
    const requestSequence = requestSequenceRef.current;
    queueMicrotask(() => {
      if (!isProfileOperationContextCurrent(context, getCurrentContext())) return;
      setLoadedEpoch(renderEpoch);
      setError(null);

      if (mode === "guest") {
        setProfile(null);
        setLoading(false);
        return;
      }
      if (mode !== "account" || !userId) {
        setProfile(null);
        setLoading(true);
        return;
      }

      const bootstrap = resolveProfileBootstrap(context, auth.profile);
      if (bootstrap) {
        setProfile(bootstrap);
        setLoading(false);
        return;
      }

      setProfile(null);
      setLoading(true);
      runProfileOperation(context, getCurrentContext, () =>
        readProfileForContext(context, accountAdapter),
      ).then(
        (next) => {
          if (
            requestSequence === requestSequenceRef.current &&
            isProfileOperationContextCurrent(context, getCurrentContext())
          ) {
            setProfile(next);
            setLoading(false);
          }
        },
        (operationError: unknown) => {
          if (
            requestSequence === requestSequenceRef.current &&
            isProfileOperationContextCurrent(context, getCurrentContext())
          ) {
            setError(getErrorMessage(operationError));
            setLoading(false);
          }
        },
      );
    });
  }, [mode, userId, auth.profile, renderEpoch, getCurrentContext]);

  const update = React.useCallback(
    async (input: ProfileUpdateInput): Promise<UserProfile> => {
      const context = getAccountContext();
      setError(null);
      try {
        const updated = await runProfileOperation(
          context,
          getCurrentContext,
          () => updateProfileForContext(context, input, accountAdapter),
        );
        requestSequenceRef.current += 1;
        setProfile(updated);
        setLoading(false);
        return updated;
      } catch (operationError) {
        if (isProfileOperationContextCurrent(context, getCurrentContext())) {
          setError(getErrorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getAccountContext, getCurrentContext],
  );

  const currentEpochLoaded = loadedEpoch === renderEpoch;
  return {
    mode,
    profile: currentEpochLoaded ? profile : null,
    loading: currentEpochLoaded ? loading : mode !== "guest",
    error: currentEpochLoaded ? error : null,
    refresh,
    update,
  };
}
