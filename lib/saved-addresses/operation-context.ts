import type { SavedAddressMode } from "@/lib/saved-addresses/client";

export interface SavedAddressOperationContext {
  mode: SavedAddressMode | null;
  generation: number;
}

export interface CurrentSavedAddressContext {
  mode: SavedAddressMode | null;
  generation: number;
}

export class SavedAddressStaleOperationError extends Error {
  public readonly code = "STALE_OPERATION" as const;

  constructor(
    message = "Operasi alamat dibatalkan karena konteks penyimpanan berubah.",
  ) {
    super(message);
    this.name = "SavedAddressStaleOperationError";
  }
}

export function createSavedAddressOperationContext(
  mode: SavedAddressMode | null,
  generation: number,
): SavedAddressOperationContext {
  return { mode, generation };
}

export function isSavedAddressOperationContextCurrent(
  operation: SavedAddressOperationContext,
  current: CurrentSavedAddressContext,
): boolean {
  return (
    operation.mode === current.mode &&
    operation.generation === current.generation
  );
}

export function assertSavedAddressOperationContextCurrent(
  operation: SavedAddressOperationContext,
  current: CurrentSavedAddressContext,
): void {
  if (!isSavedAddressOperationContextCurrent(operation, current)) {
    throw new SavedAddressStaleOperationError();
  }
}

export async function runSavedAddressOperation<T>(
  operationContext: SavedAddressOperationContext,
  getCurrentContext: () => CurrentSavedAddressContext,
  operation: () => Promise<T>,
): Promise<T> {
  assertSavedAddressOperationContextCurrent(
    operationContext,
    getCurrentContext(),
  );

  try {
    const result = await operation();
    assertSavedAddressOperationContextCurrent(
      operationContext,
      getCurrentContext(),
    );
    return result;
  } catch (error) {
    assertSavedAddressOperationContextCurrent(
      operationContext,
      getCurrentContext(),
    );
    throw error;
  }
}
