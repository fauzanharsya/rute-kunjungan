import type { RouteHistoryMode } from "./adapters";

export interface RouteHistoryIdentity {
  mode: RouteHistoryMode | null;
  userId: string | null;
}

export interface RouteHistoryOperationContext extends RouteHistoryIdentity {
  generation: number;
}

export interface RouteHistoryRequestToken {
  context: RouteHistoryOperationContext;
  sequence: number;
}

export interface RouteHistoryReadinessEpoch {
  readonly identityKey: string;
}

export class RouteHistoryStaleOperationError extends Error {
  public readonly code = "STALE_OPERATION" as const;

  constructor(message = "Operasi riwayat dibatalkan karena identitas penyimpanan berubah.") {
    super(message);
    this.name = "RouteHistoryStaleOperationError";
  }
}

export function deriveRouteHistoryIdentity(status: string, user: { id?: string } | null): RouteHistoryIdentity {
  if (status === "authenticated" && typeof user?.id === "string" && user.id.trim().length > 0) {
    return { mode: "account", userId: user.id };
  }
  if (status === "anonymous") return { mode: "guest", userId: null };
  return { mode: null, userId: null };
}

export function getRouteHistoryIdentityKey(identity: RouteHistoryIdentity): string {
  return `${identity.mode ?? "pending"}:${identity.userId ?? ""}`;
}

export function createRouteHistoryReadinessEpoch(identityKey: string): RouteHistoryReadinessEpoch {
  return { identityKey };
}

export function isRouteHistoryReadinessPublished(
  current: RouteHistoryReadinessEpoch,
  published: RouteHistoryReadinessEpoch | null,
): boolean {
  return current === published;
}

export function createRouteHistoryOperationContext(identity: RouteHistoryIdentity, generation: number): RouteHistoryOperationContext {
  return { ...identity, generation };
}

export function isRouteHistoryOperationContextCurrent(operation: RouteHistoryOperationContext, current: RouteHistoryOperationContext): boolean {
  return operation.mode === current.mode && operation.userId === current.userId && operation.generation === current.generation;
}

export function assertRouteHistoryOperationContextCurrent(operation: RouteHistoryOperationContext, current: RouteHistoryOperationContext): void {
  if (!isRouteHistoryOperationContextCurrent(operation, current)) throw new RouteHistoryStaleOperationError();
}

export function isRouteHistoryRequestCurrent(token: RouteHistoryRequestToken, current: RouteHistoryOperationContext, latestSequence: number): boolean {
  return token.sequence === latestSequence && isRouteHistoryOperationContextCurrent(token.context, current);
}

export async function runRouteHistoryOperation<T>(
  operationContext: RouteHistoryOperationContext,
  getCurrentContext: () => RouteHistoryOperationContext,
  operation: () => Promise<T>,
): Promise<T> {
  assertRouteHistoryOperationContextCurrent(operationContext, getCurrentContext());
  try {
    const result = await operation();
    assertRouteHistoryOperationContextCurrent(operationContext, getCurrentContext());
    return result;
  } catch (error) {
    assertRouteHistoryOperationContextCurrent(operationContext, getCurrentContext());
    throw error;
  }
}
