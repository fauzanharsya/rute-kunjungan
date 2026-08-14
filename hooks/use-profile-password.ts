"use client";

import * as React from "react";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { createSupabaseBrowserClient } from "@/lib/auth/client";
import { ProfileStaleOperationError } from "@/lib/profile/errors";
import {
  assertProfileOperationContextCurrent,
  isProfileOperationContextCurrent,
  type ProfileOperationContext,
} from "@/lib/profile/operation-context";
import {
  ProfilePasswordError,
  resolveProfilePasswordOperation,
  toProfilePasswordError,
  updateProfilePasswordForContext,
  type ProfilePasswordAuthClient,
  type ProfilePasswordInput,
  type ProfilePasswordPendingOperation,
} from "@/lib/profile/password";

export type { ProfilePasswordInput } from "@/lib/profile/password";
export { ProfilePasswordError } from "@/lib/profile/password";

export interface UseProfilePasswordReturn {
  available: boolean;
  pending: boolean;
  error: ProfilePasswordError | null;
  changePassword: (input: ProfilePasswordInput) => Promise<void>;
  clearError: () => void;
}

interface PasswordOperationState {
  epoch: object;
  pending: boolean;
  error: ProfilePasswordError | null;
}

interface PasswordIdentityEpoch extends Record<string, unknown> {
  status: string;
  userId: string | null;
}

const passwordAuthClient: ProfilePasswordAuthClient = {
  updateUser: (attributes) =>
    createSupabaseBrowserClient().auth.updateUser(attributes),
};

export function useProfilePassword(): UseProfilePasswordReturn {
  const auth = useAuthSession();
  const authenticatedUserId =
    auth.status === "authenticated" ? (auth.user?.id ?? null) : null;
  const renderEpoch = React.useMemo<PasswordIdentityEpoch>(
    () => ({
      status: auth.status,
      userId: authenticatedUserId,
    }),
    [auth.status, authenticatedUserId],
  );
  const modeRef = React.useRef<ProfileOperationContext["mode"]>(null);
  const userIdRef = React.useRef<string | null>(null);
  const generationRef = React.useRef(0);
  const epochRef = React.useRef(renderEpoch);
  const pendingOperationRef = React.useRef<ProfilePasswordPendingOperation | null>(
    null,
  );
  const [state, setState] = React.useState<PasswordOperationState>({
    epoch: renderEpoch,
    pending: false,
    error: null,
  });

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
    modeRef.current =
      auth.status === "authenticated"
        ? "account"
        : auth.status === "anonymous"
          ? "guest"
          : null;
    userIdRef.current = authenticatedUserId;
    epochRef.current = renderEpoch;
    return () => {
      generationRef.current += 1;
      modeRef.current = null;
      userIdRef.current = null;
    };
  }, [auth.status, authenticatedUserId, renderEpoch]);

  const getAccountContext = React.useCallback((): ProfileOperationContext => {
    if (auth.status !== "authenticated" || !authenticatedUserId) {
      throw new ProfilePasswordError(
        "Perubahan kata sandi memerlukan akun yang telah terautentikasi.",
        "AUTHENTICATED_ACCOUNT_REQUIRED",
      );
    }
    const context: ProfileOperationContext = {
      mode: "account",
      userId: authenticatedUserId,
      generation: generationRef.current,
    };
    assertProfileOperationContextCurrent(context, getCurrentContext());
    return context;
  }, [auth.status, authenticatedUserId, getCurrentContext]);

  const changePassword = React.useCallback(
    (input: ProfilePasswordInput): Promise<void> => {
      const operationEpoch = renderEpoch;
      const selected = resolveProfilePasswordOperation(
        pendingOperationRef.current,
        operationEpoch,
        async () => {
          let context: ProfileOperationContext;
          try {
            context = getAccountContext();
          } catch (error) {
            const controlledError = toProfilePasswordError(error);
            if (epochRef.current === operationEpoch) {
              setState({
                epoch: operationEpoch,
                pending: false,
                error: controlledError,
              });
            }
            throw controlledError;
          }

          setState({ epoch: operationEpoch, pending: true, error: null });
          try {
            await updateProfilePasswordForContext(
              context,
              getCurrentContext,
              input,
              passwordAuthClient,
            );
            if (
              epochRef.current === operationEpoch &&
              isProfileOperationContextCurrent(context, getCurrentContext())
            ) {
              setState({ epoch: operationEpoch, pending: false, error: null });
            }
          } catch (error) {
            if (error instanceof ProfileStaleOperationError) throw error;
            const controlledError = toProfilePasswordError(error);
            if (
              epochRef.current === operationEpoch &&
              isProfileOperationContextCurrent(context, getCurrentContext())
            ) {
              setState({
                epoch: operationEpoch,
                pending: false,
                error: controlledError,
              });
            }
            throw controlledError;
          }
        },
      );
      pendingOperationRef.current = selected;
      void selected.promise.then(
        () => {
          if (pendingOperationRef.current === selected) {
            pendingOperationRef.current = null;
          }
        },
        () => {
          if (pendingOperationRef.current === selected) {
            pendingOperationRef.current = null;
          }
        },
      );
      return selected.promise;
    },
    [getAccountContext, getCurrentContext, renderEpoch],
  );

  const clearError = React.useCallback(() => {
    setState((current) =>
      current.epoch === renderEpoch ? { ...current, error: null } : current,
    );
  }, [renderEpoch]);

  const currentEpoch = state.epoch === renderEpoch;
  return {
    available: auth.status === "authenticated" && authenticatedUserId !== null,
    pending: currentEpoch ? state.pending : false,
    error: currentEpoch ? state.error : null,
    changePassword,
    clearError,
  };
}
