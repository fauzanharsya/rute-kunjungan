"use client";

import * as React from "react";

import { useProfileMode } from "@/hooks/use-profile-mode";
import type { AddressInput } from "@/lib/validation/domain";
import {
  createAccountSavedAddressAdapter,
  createGuestSavedAddressAdapter,
  selectSavedAddressAdapter,
  type SavedAddressAdapter,
  type SavedAddressMode,
} from "@/lib/saved-addresses/client";
import {
  assertSavedAddressOperationContextCurrent,
  createSavedAddressOperationContext,
  isSavedAddressOperationContextCurrent,
  runSavedAddressOperation,
  type CurrentSavedAddressContext,
  type SavedAddressOperationContext,
} from "@/lib/saved-addresses/operation-context";
import type { SavedAddress } from "@/types/domain";

export { SavedAddressStaleOperationError } from "@/lib/saved-addresses/operation-context";

export interface UseSavedAddressesReturn {
  addresses: SavedAddress[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addAddress: (input: AddressInput) => Promise<SavedAddress>;
  updateAddress: (
    addressId: string,
    input: AddressInput,
  ) => Promise<SavedAddress>;
  deleteAddress: (addressId: string) => Promise<SavedAddress>;
}

export function isLatestSavedAddressListRequest(
  requestSequence: number,
  currentSequence: number,
): boolean {
  return requestSequence === currentSequence;
}

export function nextSavedAddressListRequestSequence(
  currentSequence: number,
): number {
  return currentSequence + 1;
}

const adapters = {
  guest: createGuestSavedAddressAdapter(),
  account: createAccountSavedAddressAdapter(),
};

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Operasi alamat tersimpan gagal.";
}

export function useSavedAddresses(): UseSavedAddressesReturn {
  const mode = useProfileMode();
  const modeRef = React.useRef<SavedAddressMode | null>(null);
  const generationRef = React.useRef(0);
  const listRequestSequenceRef = React.useRef(0);
  const renderEpoch = React.useMemo(() => ({ mode }), [mode]);
  const [addresses, setAddresses] = React.useState<SavedAddress[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [loadedEpoch, setLoadedEpoch] = React.useState(renderEpoch);

  const getCurrentContext = React.useCallback(
    (): CurrentSavedAddressContext => ({
      mode: modeRef.current,
      generation: generationRef.current,
    }),
    [],
  );

  const getAdapter = React.useCallback((): {
    context: SavedAddressOperationContext;
    adapter: SavedAddressAdapter;
  } => {
    if (mode === null) {
      throw new Error("Mode penyimpanan alamat belum tersedia.");
    }

    const context = createSavedAddressOperationContext(
      mode,
      generationRef.current,
    );
    assertSavedAddressOperationContextCurrent(context, getCurrentContext());

    return {
      context,
      adapter: selectSavedAddressAdapter(mode, adapters),
    };
  }, [mode, getCurrentContext]);

  const startListRequest = React.useCallback((): number => {
    listRequestSequenceRef.current = nextSavedAddressListRequestSequence(
      listRequestSequenceRef.current,
    );
    return listRequestSequenceRef.current;
  }, []);

  const invalidatePendingListRequests = React.useCallback((): void => {
    startListRequest();
    setError(null);
    setLoading(false);
  }, [startListRequest]);

  const isListRequestCurrent = React.useCallback(
    (
      requestSequence: number,
      context: SavedAddressOperationContext,
    ): boolean =>
      isSavedAddressOperationContextCurrent(context, getCurrentContext()) &&
      isLatestSavedAddressListRequest(
        requestSequence,
        listRequestSequenceRef.current,
      ),
    [getCurrentContext],
  );

  React.useLayoutEffect(() => {
    generationRef.current += 1;
    modeRef.current = mode;

    return () => {
      generationRef.current += 1;
      modeRef.current = null;
    };
  }, [mode]);

  const loadAddresses = React.useCallback(async (): Promise<void> => {
    const selected = getAdapter();
    const requestSequence = startListRequest();
    setLoading(true);
    setError(null);

    try {
      const next = await runSavedAddressOperation(
        selected.context,
        getCurrentContext,
        selected.adapter.list,
      );
      if (isListRequestCurrent(requestSequence, selected.context)) {
        setAddresses(next);
      }
    } catch (operationError) {
      if (isListRequestCurrent(requestSequence, selected.context)) {
        setError(getErrorMessage(operationError));
      }
      throw operationError;
    } finally {
      if (isListRequestCurrent(requestSequence, selected.context)) {
        setLoading(false);
      }
    }
  }, [getAdapter, getCurrentContext, isListRequestCurrent, startListRequest]);

  React.useEffect(() => {
    const context = createSavedAddressOperationContext(
      mode,
      generationRef.current,
    );

    queueMicrotask(() => {
      if (!isSavedAddressOperationContextCurrent(context, getCurrentContext())) {
        return;
      }

      setLoadedEpoch(renderEpoch);
      setAddresses([]);
      setError(null);
      setLoading(true);

      if (mode === null) return;

      const adapter = selectSavedAddressAdapter(mode, adapters);
      const requestSequence = startListRequest();
      runSavedAddressOperation(
        context,
        getCurrentContext,
        adapter.list,
      ).then(
        (next) => {
          if (isListRequestCurrent(requestSequence, context)) {
            setAddresses(next);
            setLoading(false);
          }
        },
        (operationError: unknown) => {
          if (isListRequestCurrent(requestSequence, context)) {
            setError(getErrorMessage(operationError));
            setLoading(false);
          }
        },
      );
    });
  }, [
    mode,
    renderEpoch,
    getCurrentContext,
    isListRequestCurrent,
    startListRequest,
  ]);

  const addAddress = React.useCallback(
    async (input: AddressInput): Promise<SavedAddress> => {
      const selected = getAdapter();
      setError(null);

      try {
        const created = await runSavedAddressOperation(
          selected.context,
          getCurrentContext,
          () => selected.adapter.add(input),
        );
        invalidatePendingListRequests();
        setAddresses((current) => [
          created,
          ...current.filter((address) => address.id !== created.id),
        ]);
        return created;
      } catch (operationError) {
        if (
          isSavedAddressOperationContextCurrent(
            selected.context,
            getCurrentContext(),
          )
        ) {
          setError(getErrorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getAdapter, getCurrentContext, invalidatePendingListRequests],
  );

  const updateAddress = React.useCallback(
    async (
      addressId: string,
      input: AddressInput,
    ): Promise<SavedAddress> => {
      const selected = getAdapter();
      setError(null);

      try {
        const updated = await runSavedAddressOperation(
          selected.context,
          getCurrentContext,
          () => selected.adapter.update(addressId, input),
        );
        invalidatePendingListRequests();
        setAddresses((current) =>
          current.map((address) =>
            address.id === updated.id ? updated : address,
          ),
        );
        return updated;
      } catch (operationError) {
        if (
          isSavedAddressOperationContextCurrent(
            selected.context,
            getCurrentContext(),
          )
        ) {
          setError(getErrorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getAdapter, getCurrentContext, invalidatePendingListRequests],
  );

  const deleteAddress = React.useCallback(
    async (addressId: string): Promise<SavedAddress> => {
      const selected = getAdapter();
      setError(null);

      try {
        const deleted = await runSavedAddressOperation(
          selected.context,
          getCurrentContext,
          () => selected.adapter.delete(addressId),
        );
        invalidatePendingListRequests();
        setAddresses((current) =>
          current.filter((address) => address.id !== deleted.id),
        );
        return deleted;
      } catch (operationError) {
        if (
          isSavedAddressOperationContextCurrent(
            selected.context,
            getCurrentContext(),
          )
        ) {
          setError(getErrorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getAdapter, getCurrentContext, invalidatePendingListRequests],
  );

  return {
    addresses: loadedEpoch === renderEpoch ? addresses : [],
    loading: loadedEpoch === renderEpoch ? loading : true,
    error: loadedEpoch === renderEpoch ? error : null,
    refresh: loadAddresses,
    addAddress,
    updateAddress,
    deleteAddress,
  };
}
