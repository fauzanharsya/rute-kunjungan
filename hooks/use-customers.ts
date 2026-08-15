"use client";

import * as React from "react";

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

function identityKey(identity: CustomerIdentity | null): string {
  if (!identity) return "unresolved";
  return `${identity.mode}:${identity.userId ?? "guest"}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Operasi pelanggan gagal.";
}

export function useCustomers(): UseCustomersResult {
  const mode = useProfileMode();
  const { status, user, profile } = useAuthSession();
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
  const renderEpoch = React.useMemo(() => ({ key, identity }), [identity, key]);
  const contextRef = React.useRef<CustomerOperationContext | null>(null);
  const generationRef = React.useRef(0);
  const listSequenceRef = React.useRef(0);
  const [customers, setCustomers] = React.useState<Customer[]>([]);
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
  }, [key, identity]);

  const getSelection = React.useCallback((): {
    context: CustomerOperationContext;
    adapter: CustomerAdapter;
  } => {
    const context = contextRef.current;
    if (!context || identityKey(context) !== key) {
      throw new CustomerOperationUnavailableError();
    }
    return {
      context,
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
    const { context, adapter } = getSelection();
    const sequence = ++listSequenceRef.current;
    setLoading(true);
    setError(null);
    try {
      const next = await runCustomerOperation(
        context,
        () => contextRef.current,
        adapter.list,
      );
      if (isCurrent(context, sequence)) setCustomers(next);
    } catch (operationError) {
      if (isCurrent(context, sequence)) setError(errorMessage(operationError));
      throw operationError;
    } finally {
      if (isCurrent(context, sequence)) setLoading(false);
    }
  }, [getSelection, isCurrent]);

  React.useEffect(() => {
    const generation = generationRef.current;
    queueMicrotask(() => {
      if (generation !== generationRef.current) return;
      setLoadedEpoch(renderEpoch);
      setCustomers([]);
      setError(null);
      if (!identity) {
        ++listSequenceRef.current;
        setLoading(true);
        return;
      }

      const { context, adapter } = getSelection();
      const sequence = ++listSequenceRef.current;
      setLoading(true);
      void runCustomerOperation(
        context,
        () => contextRef.current,
        adapter.list,
      ).then(
        (next) => {
          if (isCurrent(context, sequence)) {
            setCustomers(next);
            setLoading(false);
          }
        },
        (operationError: unknown) => {
          if (isCurrent(context, sequence)) {
            setError(errorMessage(operationError));
            setLoading(false);
          }
        },
      );
    });
  }, [key, identity, renderEpoch, getSelection, isCurrent]);

  const createCustomer = React.useCallback(
    async (input: CustomerInput): Promise<Customer> => {
      const { context, adapter } = getSelection();
      setError(null);
      try {
        const created = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => adapter.create(input),
        );
        ++listSequenceRef.current;
        setLoading(false);
        setCustomers((current) => [
          created,
          ...current.filter((customer) => customer.id !== created.id),
        ]);
        return created;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getSelection],
  );

  const updateCustomer = React.useCallback(
    async (customerId: string, input: CustomerInput): Promise<Customer> => {
      const { context, adapter } = getSelection();
      setError(null);
      try {
        const updated = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => adapter.update(customerId, input),
        );
        ++listSequenceRef.current;
        setLoading(false);
        setCustomers((current) =>
          current.map((customer) =>
            customer.id === updated.id ? updated : customer,
          ),
        );
        return updated;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getSelection],
  );

  const deleteCustomer = React.useCallback(
    async (customerId: string): Promise<Customer> => {
      const { context, adapter } = getSelection();
      setError(null);
      try {
        const deleted = await runCustomerOperation(
          context,
          () => contextRef.current,
          () => adapter.delete(customerId),
        );
        ++listSequenceRef.current;
        setLoading(false);
        setCustomers((current) =>
          current.filter((customer) => customer.id !== deleted.id),
        );
        return deleted;
      } catch (operationError) {
        if (isCustomerOperationCurrent(context, contextRef.current)) {
          setError(errorMessage(operationError));
        }
        throw operationError;
      }
    },
    [getSelection],
  );

  const current = loadedEpoch === renderEpoch;
  return {
    customers: current ? customers : [],
    loading: current ? loading : true,
    ready: current && identity !== null,
    error: current ? error : null,
    refresh: load,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  };
}
