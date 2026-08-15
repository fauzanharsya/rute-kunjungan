import type { AuthSessionStatus } from "@/lib/auth/session-state";
import type { CustomerMode } from "./client";

export interface CustomerIdentity {
  mode: CustomerMode;
  userId: string | null;
}

export interface CustomerOperationContext extends CustomerIdentity {
  generation: number;
}

export class CustomerOperationUnavailableError extends Error {
  public readonly code = "OPERATION_UNAVAILABLE" as const;

  constructor(message = "Mode pelanggan belum siap.") {
    super(message);
    this.name = "CustomerOperationUnavailableError";
  }
}

export class CustomerStaleOperationError extends Error {
  public readonly code = "STALE_OPERATION" as const;

  constructor(message = "Operasi pelanggan dibatalkan karena identitas berubah.") {
    super(message);
    this.name = "CustomerStaleOperationError";
  }
}

export function resolveCustomerIdentity({
  mode,
  status,
  userId,
  profileId,
}: {
  mode: CustomerMode | null;
  status: AuthSessionStatus;
  userId: string | null;
  profileId: string | null;
}): CustomerIdentity | null {
  if (mode === "guest" && status === "anonymous") {
    return { mode: "guest", userId: null };
  }
  if (
    mode === "account" &&
    status === "authenticated" &&
    userId !== null &&
    profileId === userId
  ) {
    return { mode: "account", userId };
  }
  return null;
}

export function isCustomerOperationCurrent(
  operation: CustomerOperationContext,
  current: CustomerOperationContext | null,
): boolean {
  return (
    current !== null &&
    operation.mode === current.mode &&
    operation.userId === current.userId &&
    operation.generation === current.generation
  );
}

export async function runCustomerOperation<T>(
  operation: CustomerOperationContext,
  getCurrent: () => CustomerOperationContext | null,
  work: () => Promise<T>,
): Promise<T> {
  if (!isCustomerOperationCurrent(operation, getCurrent())) {
    throw new CustomerStaleOperationError();
  }
  try {
    const result = await work();
    if (!isCustomerOperationCurrent(operation, getCurrent())) {
      throw new CustomerStaleOperationError();
    }
    return result;
  } catch (error) {
    if (!isCustomerOperationCurrent(operation, getCurrent())) {
      throw new CustomerStaleOperationError();
    }
    throw error;
  }
}
