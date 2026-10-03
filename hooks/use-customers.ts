"use client";

import * as React from "react";
import {
  acknowledgeCacheMutation,
  beginCacheRead,
  commitCacheRead,
  getIdentityCacheOwner,
  getCacheInvalidationRevision,
  getServerCacheInvalidationRevision,
  getServerCacheSnapshot,
  invalidateIdentityCache,
  isCacheAuthorizationError,
  isCacheTicketCurrent,
  patchCachedList,
  readIdentityCache,
  setVerifiedAccountCacheOwner,
  subscribeIdentityCache,
  type CacheOwner,
} from "@/lib/data/identity-cache";

import { useAuthSession } from "@/components/auth/AuthSessionProvider";
import { useProfileMode } from "@/hooks/use-profile-mode";
import {
  createAccountCustomerAdapter,
  createGuestCustomerAdapter,
  type CustomerAdapter,
} from "@/lib/customers/client";
import {
  CustomerOperationUnavailableError,
  isCustomerOperationCurrent,
  resolveCustomerIdentity,
  runCustomerOperation,
  type CustomerIdentity,
  type CustomerOperationContext,
} from "@/lib/customers/operation-context";
import type { CustomerInput } from "@/lib/validation/domain";
import type { Customer } from "@/types/domain";

export {
  CustomerOperationUnavailableError,
  CustomerStaleOperationError,
} from "@/lib/customers/operation-context";

export interface UseCustomersResult {
  customers: Customer[];
  loading: boolean;
  ready: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  createCustomer: (input: CustomerInput) => Promise<Customer>;
  updateCustomer: (
    customerId: string,
    input: CustomerInput,
  ) => Promise<Customer>;
  deleteCustomer: (customerId: string) => Promise<Customer>;
}

const guestAdapter = createGuestCustomerAdapter();
const emptyCustomers: Customer[] = [];

function identityKey(identity: CustomerIdentity | null): string {
  if (!identity) return "unresolved";
  return `${identity.mode}:${identity.userId ?? "guest"}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Operasi pelanggan gagal.";
}

export function useCustomers(): UseCustomersResult {
  const mode = useProfileMode();
  const { status, user, profile, refresh: recoverAuth } = useAuthSession();
  const identity = React.useMemo(
    () =>
      resolveCustomerIdentity({
        mode,
        status,
        userId: user?.id ?? null,
        profileId: profile?.id ?? null,
      }),
    [mode, status, user?.id, profile?.id],
  );
  const key = identityKey(identity);
  const owner = getIdentityCacheOwner(identity?.mode ?? null, identity?.userId);
  const cached = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => readIdentityCache<Customer[]>(owner, "customers"), [owner]), getServerCacheSnapshot);
  const invalidationRevision = React.useSyncExternalStore(subscribeIdentityCache, React.useCallback(() => getCacheInvalidationRevision(owner, "customers"), [owner]), getServerCacheInvalidationRevision);
  const renderEpoch = React.useMemo(() => ({ key, identity, owner }), [identity, key, owner]);
  const contextRef = React.useRef<CustomerOperationContext | null>(null);
  const generationRef = React.useRef(0);
  const listSequenceRef = React.useRef(0);
  const listReadRevisionRef = React.useRef<{ owner: CacheOwner | null; revision: number } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [loadedEpoch, setLoadedEpoch] = React.useState(renderEpoch);

  React.useLayoutEffect(() => {
    generationRef.current += 1;
    contextRef.current = identity
      ? { ...identity, generation: generationRef.current }
      : null;
    return () => {
      generationRef.current += 1;
      contextRef.current = null;
    };
  }, [key, identity, owner]);

  const getSelection = React.useCallback((): {
    context: CustomerOperationContext;
    adapter: CustomerAdapter;
    owner: CacheOwner | null;
  } => {
    const context = contextRef.current;
    if (!context || identityKey(context) !== key) {
      throw new CustomerOperationUnavailableError();
    }
    const selectedOwner = getIdentityCacheOwner(context.mode, context.userId);
    if (context.mode === "account" && !selectedOwner) throw new CustomerOperationUnavailableError();
    return {
      context,
      owner: selectedOwner,
      adapter:
        context.mode === "guest"
          ? guestAdapter
          : createAccountCustomerAdapter(context.userId as string),
    };
  }, [key]);

  const isCurrent = React.useCallback(
    (context: CustomerOperationContext, sequence: number): boolean =>
      isCustomerOperationCurrent(context, contextRef.current) &&
      sequence === listSequenceRef.current,
    [],
  );

  const load = React.useCallback(async (): Promise<void> => {
    const { context, adapter, owner: selectedOwner } = getSelection();
    const ticket = beginCacheRead(selectedOwner, "customers");
    listReadRevisionRef.current = { owner: selectedOwner, revision: getCacheInvalidationRevision(selectedOwner, "customers") };
    const background = readIdentityCache(selectedOwner, "customers") !== null;
    const sequence = ++listSequenceRef.current;
    setLoading(!background);
    setError(null);
    try {
      await runCustomerOperation(
        context,
        () => contextRef.current,
        async () => commitCacheRead(ticket, await adapter.list()),
      );
    } catch (operationError) {
      if (isCurrent(context, sequence) && (!ticket || isCacheTicketCurrent(ticket))) {
        if (isCacheAuthorizationError(operationError)) {
          invalidateIdentityCache(selectedOwner, "customers", true);
          setVerifiedAccountCacheOwner(null);
          setError(errorMessage(operationError));
          void recoverAuth();
        } else if (!background) setError(errorMessage(operationError));
      }
      throw operationError;
    } finally {
      if (isCurrent(context, sequence) && (!ticket || isCacheTicketCurrent(ticket))) setLoading(false);
    }
  }, [getSelection, isCurrent, recoverAuth]);

  React.useEffect(() => {
    const generation = generationRef.current;
    queueMicrotask(() => {
      if (generation !== generationRef.current) return;
      setLoadedEpoch(renderEpoch);
      setError(null);
      if (!identity) {
        ++listSequenceRef.current;
        setLoading(true);
        return;
      }

      void load().catch(() => undefined);
    });
  }, [key, identity, renderEpoch, load, owner]);

  React.useEffect(() => {
    if (!invalidationRevision || loadedEpoch !== renderEpoch || !identity || !contextRef.current) return;
    const attempted = listReadRevisionRef.current;
    if (attempted?.owner === owner && attempted.revision === invalidationRevision) return;
    void load().catch(() => undefined);
  }, [invalidationRevision, loadedEpoch, renderEpoch, identity, owner, load]);

  const createCustomer = React.useCallback(
    async (input: CustomerInput): Promise<Customer> => {
      const { context, adapter, owner: selectedOwner } = getSelection();
      setError(null);
      try {
        const created = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => acknowledgeCacheMutation(selectedOwner, () => adapter.create(input), (created) => patchCachedList<Customer>(selectedOwner, "customers", (current) => [created, ...current.filter((customer) => customer.id !== created.id)]), (currentOwner) => invalidateIdentityCache(currentOwner, "customers")),
        );
        ++listSequenceRef.current;
        void load().catch(() => undefined);
        return created;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
          if (isCacheAuthorizationError(operationError)) void recoverAuth();
          else void load().catch(() => undefined);
        }
        throw operationError;
      }
    },
    [getSelection, load, recoverAuth],
  );

  const updateCustomer = React.useCallback(
    async (customerId: string, input: CustomerInput): Promise<Customer> => {
      const { context, adapter, owner: selectedOwner } = getSelection();
      setError(null);
      try {
        const updated = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => acknowledgeCacheMutation(selectedOwner, () => adapter.update(customerId, input), (updated) => patchCachedList<Customer>(selectedOwner, "customers", (current) => current.map((customer) => customer.id === updated.id ? updated : customer)), (currentOwner) => invalidateIdentityCache(currentOwner, "customers")),
        );
        ++listSequenceRef.current;
        void load().catch(() => undefined);
        return updated;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
          if (isCacheAuthorizationError(operationError)) void recoverAuth();
          else void load().catch(() => undefined);
        }
        throw operationError;
      }
    },
    [getSelection, load, recoverAuth],
  );

  const deleteCustomer = React.useCallback(
    async (customerId: string): Promise<Customer> => {
      const { context, adapter, owner: selectedOwner } = getSelection();
      setError(null);
      try {
        const deleted = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => acknowledgeCacheMutation(selectedOwner, () => adapter.delete(customerId), (deleted) => patchCachedList<Customer>(selectedOwner, "customers", (current) => current.filter((customer) => customer.id !== deleted.id)), (currentOwner) => invalidateIdentityCache(currentOwner, "customers")),
        );
        ++listSequenceRef.current;
        void load().catch(() => undefined);
        return deleted;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
          if (isCacheAuthorizationError(operationError)) void recoverAuth();
          else void load().catch(() => undefined);
        }
        throw operationError;
      }
    },
    [getSelection, load, recoverAuth],
  );

  const current = loadedEpoch === renderEpoch;
  return {
    customers: cached?.data ?? emptyCustomers,
    loading: cached ? false : current ? loading : true,
    ready: current && identity !== null && (identity.mode !== "account" || owner !== null),
    error: current ? error : null,
    refresh: load,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  };
}
