export interface GpsRequestGuard {
  generation: number;
  controller: AbortController | null;
  positionKey: string | null;
}

export function createGpsRequestGuard(): GpsRequestGuard {
  return { generation: 0, controller: null, positionKey: null };
}

export function invalidateGpsRequest(guard: GpsRequestGuard): number {
  guard.generation += 1;
  guard.controller?.abort();
  guard.controller = null;
  guard.positionKey = null;
  return guard.generation;
}

export function beginGpsRequest(guard: GpsRequestGuard): number {
  return invalidateGpsRequest(guard);
}

export function beginGpsReverseGeocode(
  guard: GpsRequestGuard,
  generation: number,
  positionKey: string,
): AbortController | null {
  if (guard.generation !== generation || guard.positionKey === positionKey) {
    return null;
  }

  guard.controller?.abort();
  const controller = new AbortController();
  guard.controller = controller;
  guard.positionKey = positionKey;
  return controller;
}

export function isGpsRequestCurrent(
  guard: GpsRequestGuard,
  generation: number,
  controller?: AbortController,
): boolean {
  return (
    guard.generation === generation &&
    (!controller ||
      (guard.controller === controller && !controller.signal.aborted))
  );
}

export function finishGpsRequest(
  guard: GpsRequestGuard,
  generation: number,
  controller: AbortController,
): boolean {
  if (!isGpsRequestCurrent(guard, generation, controller)) return false;
  guard.controller = null;
  return true;
}
