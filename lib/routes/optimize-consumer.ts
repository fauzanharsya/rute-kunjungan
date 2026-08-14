import type { AuthSessionStatus } from "@/lib/auth/session-state";
import type {
  Customer,
  LocationPoint,
  OptimizedRouteResult,
  VehicleFuelSettings,
} from "@/types/domain";
import { isOptimizedRouteResult } from "@/types/domain";

export const ROUTE_RESULT_SNAPSHOT_KEY = "rutekunjungan.lastResult";

export type OptimizeConsumerIdentity =
  | { mode: "account"; userId: string }
  | { mode: "guest" }
  | { mode: "unavailable" };

export type RouteResultOwner = Exclude<
  OptimizeConsumerIdentity,
  { mode: "unavailable" }
>;

export interface RouteResultSnapshot {
  owner: RouteResultOwner;
  result: OptimizedRouteResult;
}

export type ParsedOptimizeResponse =
  | { valid: true; data: OptimizedRouteResult }
  | { valid: false; errorMessage: string | null };

interface OptimizeRequestInput {
  identity: OptimizeConsumerIdentity;
  startPoint: LocationPoint;
  customerIds: string[];
  customers: Customer[];
  endPoint: LocationPoint;
  vehicleFuelSettings: VehicleFuelSettings | null;
}

export function resolveOptimizeConsumerIdentity({
  status,
  userId,
  profileId,
}: {
  status: AuthSessionStatus;
  userId: string | null;
  profileId: string | null;
}): OptimizeConsumerIdentity {
  if (
    status === "authenticated" &&
    userId !== null &&
    profileId === userId
  ) {
    return { mode: "account", userId };
  }
  if (status === "anonymous") return { mode: "guest" };
  return { mode: "unavailable" };
}

export function buildOptimizeRequest(input: OptimizeRequestInput): object {
  if (input.identity.mode === "unavailable") {
    throw new Error("Identitas penyimpanan belum terverifikasi.");
  }

  if (input.identity.mode === "account") {
    return {
      mode: "account",
      startPoint: input.startPoint,
      customerIds: input.customerIds,
      endPoint: input.endPoint,
    };
  }

  const selectedIds = new Set(input.customerIds);
  return {
    startPoint: input.startPoint,
    customers: input.customers
      .filter((customer) => selectedIds.has(customer.id))
      .map((customer) => ({
        id: customer.id,
        name: customer.name,
        address: customer.address,
        latitude: customer.latitude,
        longitude: customer.longitude,
      })),
    endPoint: input.endPoint,
    vehicleFuelSettings: input.vehicleFuelSettings ?? undefined,
  };
}

export function saveRouteResultSnapshot(
  storage: Pick<Storage, "setItem">,
  owner: RouteResultOwner,
  result: OptimizedRouteResult,
): void {
  storage.setItem(
    ROUTE_RESULT_SNAPSHOT_KEY,
    JSON.stringify({ version: 2, owner, result }),
  );
}

function parseRouteResultOwner(value: unknown): RouteResultOwner | null {
  if (typeof value !== "object" || value === null) return null;
  const owner = value as Record<string, unknown>;
  if (owner.mode === "guest" && Object.keys(owner).length === 1) {
    return { mode: "guest" };
  }
  if (
    owner.mode === "account" &&
    typeof owner.userId === "string" &&
    owner.userId.length > 0 &&
    Object.keys(owner).length === 2
  ) {
    return { mode: "account", userId: owner.userId };
  }
  return null;
}

export function consumeRouteResultSnapshot(
  storage: Pick<Storage, "getItem" | "removeItem">,
): RouteResultSnapshot | null {
  const raw = storage.getItem(ROUTE_RESULT_SNAPSHOT_KEY);
  storage.removeItem(ROUTE_RESULT_SNAPSHOT_KEY);
  if (!raw) return null;

  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const value = parsed as Record<string, unknown>;
    const owner = parseRouteResultOwner(value.owner);
    if (
      value.version !== 2 ||
      owner === null ||
      !isOptimizedRouteResult(value.result)
    ) {
      return null;
    }
    return {
      owner,
      result: value.result,
    };
  } catch {
    return null;
  }
}

export function isRouteResultOwnerVerified({
  owner,
  status,
  userId,
  profileId,
}: {
  owner: RouteResultOwner | null;
  status: AuthSessionStatus;
  userId: string | null;
  profileId: string | null;
}): boolean {
  if (owner?.mode === "guest") return status === "anonymous";
  if (owner?.mode === "account") {
    return (
      status === "authenticated" &&
      userId === owner.userId &&
      profileId === owner.userId
    );
  }
  return false;
}

export function parseOptimizeResponse(value: unknown): ParsedOptimizeResponse {
  if (typeof value !== "object" || value === null) {
    return { valid: false, errorMessage: null };
  }

  const response = value as Record<string, unknown>;
  if (isOptimizedRouteResult(response.data)) {
    return { valid: true, data: response.data };
  }

  const error = response.error;
  const errorMessage =
    typeof error === "object" &&
    error !== null &&
    typeof (error as Record<string, unknown>).message === "string"
      ? ((error as Record<string, unknown>).message as string)
      : null;
  return { valid: false, errorMessage };
}
