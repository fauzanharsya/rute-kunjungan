import type { VehicleFuelSettingsMode } from "@/lib/settings/client";
import type { AuthSessionStatus } from "@/lib/auth/session-state";

export interface VehicleFuelSettingsIdentity {
  mode: VehicleFuelSettingsMode;
  userId: string | null;
}

export interface VehicleFuelSettingsOperationContext {
  identity: VehicleFuelSettingsIdentity | null;
  generation: number;
}

export class VehicleFuelSettingsStaleOperationError extends Error {
  public readonly code = "STALE_OPERATION" as const;

  constructor() {
    super("Operasi pengaturan dibatalkan karena identitas penyimpanan berubah.");
    this.name = "VehicleFuelSettingsStaleOperationError";
  }
}

export function resolveVehicleFuelSettingsIdentity(
  status: AuthSessionStatus,
  userId: string | null,
): VehicleFuelSettingsIdentity | null {
  if (status === "authenticated" && userId) {
    return { mode: "account", userId };
  }
  if (status === "anonymous") return { mode: "guest", userId: null };
  return null;
}

export function getVehicleFuelSettingsIdentityKey(
  identity: VehicleFuelSettingsIdentity | null,
): string {
  if (!identity) return "unavailable";
  return identity.mode === "guest" ? "guest" : `account:${identity.userId}`;
}

export function isVehicleFuelSettingsOperationCurrent(
  operation: VehicleFuelSettingsOperationContext,
  current: VehicleFuelSettingsOperationContext,
): boolean {
  return (
    operation.generation === current.generation &&
    getVehicleFuelSettingsIdentityKey(operation.identity) ===
      getVehicleFuelSettingsIdentityKey(current.identity)
  );
}

export function assertVehicleFuelSettingsOperationCurrent(
  operation: VehicleFuelSettingsOperationContext,
  current: VehicleFuelSettingsOperationContext,
): void {
  if (!isVehicleFuelSettingsOperationCurrent(operation, current)) {
    throw new VehicleFuelSettingsStaleOperationError();
  }
}

export async function runVehicleFuelSettingsOperation<T>(
  operationContext: VehicleFuelSettingsOperationContext,
  getCurrentContext: () => VehicleFuelSettingsOperationContext,
  operation: () => Promise<T>,
): Promise<T> {
  assertVehicleFuelSettingsOperationCurrent(
    operationContext,
    getCurrentContext(),
  );
  try {
    const result = await operation();
    assertVehicleFuelSettingsOperationCurrent(
      operationContext,
      getCurrentContext(),
    );
    return result;
  } catch (error) {
    assertVehicleFuelSettingsOperationCurrent(
      operationContext,
      getCurrentContext(),
    );
    throw error;
  }
}

export function isLatestVehicleFuelSettingsRequest(
  requestSequence: number,
  currentSequence: number,
): boolean {
  return requestSequence === currentSequence;
}

export function nextVehicleFuelSettingsRequestSequence(
  currentSequence: number,
): number {
  return currentSequence + 1;
}
