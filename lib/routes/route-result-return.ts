import { calculateRouteEstimate } from "@/lib/routes/estimates";
import type { RouteResultOwner } from "@/lib/routes/optimize-consumer";
import {
  isOptimizedRouteResult,
  type OptimizedRouteResult,
  type VehicleFuelSettings,
} from "@/types/domain";

export const ROUTE_RESULT_RETURN_TARGET = "/rute/hasil";
export const ROUTE_RESULT_RETURN_SNAPSHOT_KEY =
  "rutekunjungan.routeResultReturn.v2";
export const ROUTE_RESULT_RETURN_SNAPSHOT_TTL_MS = 30 * 60 * 1000;

const DEFAULT_RETURN_TARGET = "/profil";
const SNAPSHOT_VERSION = 2;

export interface RouteResultReturnSnapshotData {
  owner: RouteResultOwner;
  result: OptimizedRouteResult;
}

interface RouteResultReturnSnapshot extends RouteResultReturnSnapshotData {
  version: number;
  savedAt: number;
}

export function resolveRouteResultReturnTarget(
  value: string | null | undefined,
): string {
  return value === ROUTE_RESULT_RETURN_TARGET
    ? ROUTE_RESULT_RETURN_TARGET
    : DEFAULT_RETURN_TARGET;
}

export function parseRouteResultReturnSnapshot(
  raw: string,
  now = Date.now(),
): RouteResultReturnSnapshotData | null {
  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof parsed !== "object" || parsed === null) return null;

  const snapshot = parsed as Partial<RouteResultReturnSnapshot>;
  const owner = snapshot.owner;
  const validOwner =
    (owner?.mode === "guest" && Object.keys(owner).length === 1) ||
    (owner?.mode === "account" &&
      typeof owner.userId === "string" &&
      owner.userId.length > 0 &&
      Object.keys(owner).length === 2);
  if (
    snapshot.version !== SNAPSHOT_VERSION ||
    typeof snapshot.savedAt !== "number" ||
    !Number.isFinite(snapshot.savedAt) ||
    snapshot.savedAt > now ||
    now - snapshot.savedAt > ROUTE_RESULT_RETURN_SNAPSHOT_TTL_MS ||
    !validOwner ||
    !isOptimizedRouteResult(snapshot.result)
  ) {
    return null;
  }

  return { owner: owner as RouteResultOwner, result: snapshot.result };
}

export function saveRouteResultReturnSnapshot(
  storage: Pick<Storage, "setItem">,
  result: OptimizedRouteResult,
  owner: RouteResultOwner,
  now = Date.now(),
): void {
  const snapshot: RouteResultReturnSnapshot = {
    version: SNAPSHOT_VERSION,
    savedAt: now,
    owner,
    result,
  };

  storage.setItem(
    ROUTE_RESULT_RETURN_SNAPSHOT_KEY,
    JSON.stringify(snapshot),
  );
}

export function consumeRouteResultReturnSnapshot(
  storage: Pick<Storage, "getItem" | "removeItem">,
  now = Date.now(),
): RouteResultReturnSnapshotData | null {
  const raw = storage.getItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY);
  if (raw === null) return null;

  storage.removeItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY);
  return parseRouteResultReturnSnapshot(raw, now);
}

export function clearRouteResultReturnSnapshot(
  storage: Pick<Storage, "removeItem">,
): void {
  storage.removeItem(ROUTE_RESULT_RETURN_SNAPSHOT_KEY);
}

export function recalculateRouteFuelEstimate(
  result: OptimizedRouteResult,
  settings: Pick<
    VehicleFuelSettings,
    "fuelConsumptionKmPerLiter" | "fuelPricePerLiter"
  >,
): OptimizedRouteResult {
  return {
    ...result,
    estimate: calculateRouteEstimate(
      result.estimate.totalDistanceMeters,
      result.estimate.totalDurationSeconds,
      settings.fuelConsumptionKmPerLiter,
      settings.fuelPricePerLiter,
    ),
  };
}
