"use client";

import * as React from "react";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { createAccountVehicleFuelSettingsAdapter } from "@/lib/settings/account";
import {
  selectVehicleFuelSettingsAdapter,
  type VehicleFuelSettingsAdapter,
} from "@/lib/settings/client";
import { createGuestVehicleFuelSettingsAdapter } from "@/lib/settings/guest";
import {
  assertVehicleFuelSettingsOperationCurrent,
  getVehicleFuelSettingsIdentityKey,
  isLatestVehicleFuelSettingsRequest,
  isVehicleFuelSettingsOperationCurrent,
  nextVehicleFuelSettingsRequestSequence,
  resolveVehicleFuelSettingsIdentity,
  runVehicleFuelSettingsOperation,
  type VehicleFuelSettingsIdentity,
  type VehicleFuelSettingsOperationContext,
} from "@/lib/settings/operation-context";
import type { VehicleFuelSettings } from "@/types/domain";

export { VehicleFuelSettingsStaleOperationError } from "@/lib/settings/operation-context";

export interface UseVehicleFuelSettingsReturn {
  settings: VehicleFuelSettings | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  update: (settings: VehicleFuelSettings) => Promise<VehicleFuelSettings>;
}

const adapters = {
  guest: createGuestVehicleFuelSettingsAdapter(),
  account: createAccountVehicleFuelSettingsAdapter(),
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Operasi pengaturan kendaraan dan bensin gagal.";
}

export function useVehicleFuelSettings(): UseVehicleFuelSettingsReturn {
  const { status, user } = useAuthSession();
  const identity = React.useMemo(
    () => resolveVehicleFuelSettingsIdentity(status, user?.id ?? null),
    [status, user?.id],
  );
  const identityKey = getVehicleFuelSettingsIdentityKey(identity);
  const identityRef = React.useRef<VehicleFuelSettingsIdentity | null>(null);
  const generationRef = React.useRef(0);
  const listSequenceRef = React.useRef(0);
  const mutationSequenceRef = React.useRef(0);
  const [settings, setSettings] = React.useState<VehicleFuelSettings | null>(null);
  const [loading, setLoading] = React.useState(identity !== null);
  const [error, setError] = React.useState<string | null>(null);
  const [loadedIdentityKey, setLoadedIdentityKey] = React.useState(identityKey);

  const getCurrentContext = React.useCallback(
    (): VehicleFuelSettingsOperationContext => ({
      identity: identityRef.current,
      generation: generationRef.current,
    }),
    [],
  );

  const selectAdapter = React.useCallback((): {
    context: VehicleFuelSettingsOperationContext;
    adapter: VehicleFuelSettingsAdapter;
  } => {
    if (!identity) throw new Error("Mode pengaturan belum tersedia.");
    const context = {
      identity,
      generation: generationRef.current,
    };
    assertVehicleFuelSettingsOperationCurrent(context, getCurrentContext());
    return {
      context,
      adapter: selectVehicleFuelSettingsAdapter(identity.mode, adapters),
    };
  }, [identity, getCurrentContext]);

  const nextListSequence = React.useCallback((): number => {
    listSequenceRef.current = nextVehicleFuelSettingsRequestSequence(
      listSequenceRef.current,
    );
    return listSequenceRef.current;
  }, []);

  const isListCurrent = React.useCallback(
    (sequence: number, context: VehicleFuelSettingsOperationContext): boolean =>
      isVehicleFuelSettingsOperationCurrent(context, getCurrentContext()) &&
      isLatestVehicleFuelSettingsRequest(sequence, listSequenceRef.current),
    [getCurrentContext],
  );

  React.useLayoutEffect(() => {
    generationRef.current += 1;
    identityRef.current = identity;
    listSequenceRef.current += 1;
    mutationSequenceRef.current += 1;
    return () => {
      generationRef.current += 1;
      identityRef.current = null;
      listSequenceRef.current += 1;
      mutationSequenceRef.current += 1;
    };
  }, [identityKey, identity]);

  const refresh = React.useCallback(async (): Promise<void> => {
    const selected = selectAdapter();
    const sequence = nextListSequence();
    setLoading(true);
    setError(null);
    try {
      const next = await runVehicleFuelSettingsOperation(
        selected.context,
        getCurrentContext,
        selected.adapter.get,
      );
      if (isListCurrent(sequence, selected.context)) setSettings(next);
    } catch (operationError) {
      if (isListCurrent(sequence, selected.context)) {
        setError(getErrorMessage(operationError));
      }
      throw operationError;
    } finally {
      if (isListCurrent(sequence, selected.context)) setLoading(false);
    }
  }, [getCurrentContext, isListCurrent, nextListSequence, selectAdapter]);

  React.useEffect(() => {
    const context = getCurrentContext();
    queueMicrotask(() => {
      if (!isVehicleFuelSettingsOperationCurrent(context, getCurrentContext())) {
        return;
      }
      setLoadedIdentityKey(identityKey);
      setSettings(null);
      setError(null);
      setLoading(identity !== null);
      if (!identity) return;

      const sequence = nextListSequence();
      const adapter = selectVehicleFuelSettingsAdapter(identity.mode, adapters);
      runVehicleFuelSettingsOperation(context, getCurrentContext, adapter.get).then(
        (next) => {
          if (isListCurrent(sequence, context)) {
            setSettings(next);
            setLoading(false);
          }
        },
        (operationError: unknown) => {
          if (isListCurrent(sequence, context)) {
            setError(getErrorMessage(operationError));
            setLoading(false);
          }
        },
      );
    });
  }, [
    identity,
    identityKey,
    getCurrentContext,
    isListCurrent,
    nextListSequence,
  ]);

  const update = React.useCallback(
    async (input: VehicleFuelSettings): Promise<VehicleFuelSettings> => {
      const selected = selectAdapter();
      const mutationSequence = ++mutationSequenceRef.current;
      setError(null);
      try {
        const updated = await runVehicleFuelSettingsOperation(
          selected.context,
          getCurrentContext,
          () => selected.adapter.update(input),
        );
        if (mutationSequence !== mutationSequenceRef.current) {
          return updated;
        }
        nextListSequence();
        setSettings(updated);
        setLoading(false);
        return updated;
      } catch (operationError) {
        if (
          isVehicleFuelSettingsOperationCurrent(
            selected.context,
            getCurrentContext(),
          ) &&
          mutationSequence === mutationSequenceRef.current
        ) {
          setError(getErrorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getCurrentContext, nextListSequence, selectAdapter],
  );

  const isCurrentRender = loadedIdentityKey === identityKey;
  return {
    settings: isCurrentRender ? settings : null,
    loading: isCurrentRender ? loading : identity !== null,
    error: isCurrentRender ? error : null,
    refresh,
    update,
  };
}
