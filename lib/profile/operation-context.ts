import type { ProfileMode } from "@/lib/profile/source";
import { ProfileStaleOperationError } from "@/lib/profile/errors";

export interface ProfileOperationContext {
  mode: ProfileMode | null;
  userId: string | null;
  generation: number;
}

export function isProfileOperationContextCurrent(
  operation: ProfileOperationContext,
  current: ProfileOperationContext,
): boolean {
  return (
    operation.mode === current.mode &&
    operation.userId === current.userId &&
    operation.generation === current.generation
  );
}

export function assertProfileOperationContextCurrent(
  operation: ProfileOperationContext,
  current: ProfileOperationContext,
): void {
  if (!isProfileOperationContextCurrent(operation, current)) {
    throw new ProfileStaleOperationError();
  }
}

export async function runProfileOperation<T>(
  operationContext: ProfileOperationContext,
  getCurrentContext: () => ProfileOperationContext,
  operation: () => Promise<T>,
): Promise<T> {
  assertProfileOperationContextCurrent(
    operationContext,
    getCurrentContext(),
  );
  try {
    const result = await operation();
    assertProfileOperationContextCurrent(
      operationContext,
      getCurrentContext(),
    );
    return result;
  } catch (error) {
    assertProfileOperationContextCurrent(
      operationContext,
      getCurrentContext(),
    );
    throw error;
  }
}
