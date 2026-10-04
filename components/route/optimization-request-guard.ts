import type { GuestEnvelopeResult } from "@/lib/guest/store";
import type { GuestMode } from "@/lib/guest/types";
import { resolveEffectiveEndPoint } from "@/lib/routes/location-selection";
import { getRouteDraftInputKey, isRouteDraftTerminal } from "@/lib/routes/step-navigation";
import type { OptimizedRouteResult, RoutePlanDraft } from "@/types/domain";

export function getRouteStorageIdentityKey(read: GuestEnvelopeResult, mode: GuestMode | null): string | null {
  const envelope = read.envelope;
  if (read.isNew || read.versionMismatch || !envelope.guestId || !envelope.createdAt) return null;
  return JSON.stringify([envelope.guestId, envelope.createdAt, mode]);
}

export function getRouteOptimizationStorageKey(read: GuestEnvelopeResult, mode: GuestMode | null): string | null {
  const identityKey = getRouteStorageIdentityKey(read, mode);
  if (!identityKey) return null;
  const { activeRouteDraft: draft, customers, vehicleFuelSettings: settings } = read.envelope;
  const selected = draft?.selectedCustomerIds.map((id) => {
    const customer = customers.find((candidate) => candidate.id === id);
    return customer ? [id, customer.name, customer.address, customer.latitude, customer.longitude] : [id, null];
  });
  return JSON.stringify([
    identityKey,
    draft ? getRouteDraftInputKey(draft) : null,
    draft ? isRouteDraftTerminal(draft) : false,
    selected,
    settings?.fuelConsumptionKmPerLiter,
    settings?.fuelPricePerLiter,
    settings?.fuelType,
  ]);
}

function storedCoordinateUnits(value: number): number | null {
  if (!Number.isFinite(value) || Math.abs(value) > 180) return null;
  const [coefficient = "0", exponent = "0"] = Math.abs(value).toString().split("e");
  const [whole = "0", fraction = ""] = coefficient.split(".");
  const cut = whole.length + Number(exponent) + 8;
  if (cut < 0) return 0;
  const digits = (whole + fraction).padEnd(cut + 1, "0");
  const units = Number(digits.slice(0, cut) || "0") + (Number(digits[cut]) >= 5 ? 1 : 0);
  return value < 0 ? -units : units;
}

function coordinatesMatch(left: number, right: number): boolean {
  const normalized = storedCoordinateUnits(left);
  return normalized !== null && normalized === storedCoordinateUnits(right);
}

export function matchesTerminalResultDraft(draft: RoutePlanDraft | null, result: OptimizedRouteResult): boolean {
  if (!draft || !isRouteDraftTerminal(draft) || !draft.startPoint) return false;
  const end = resolveEffectiveEndPoint(draft.startPoint, draft.endPoint, draft.endPointMode);
  if (!end || draft.selectedCustomerIds.length === 0 || new Set(draft.selectedCustomerIds).size !== draft.selectedCustomerIds.length) return false;
  const stops = [...result.orderedStops].sort((a, b) => a.orderIndex - b.orderIndex);
  if (stops.length !== draft.selectedCustomerIds.length + 2 || stops.some((stop, index) => stop.orderIndex !== index)) return false;
  const startStop = stops[0];
  const endStop = stops[stops.length - 1];
  if (!startStop || !endStop || startStop.stopType !== "start" || endStop.stopType !== "end") return false;
  const pointMatches = (point: NonNullable<RoutePlanDraft["startPoint"]>, stop: typeof startStop) =>
    point.label === stop.nameSnapshot && point.address === stop.addressSnapshot &&
    coordinatesMatch(point.latitude, stop.latitude) && coordinatesMatch(point.longitude, stop.longitude);
  if (!pointMatches(draft.startPoint, startStop) || !pointMatches(end, endStop)) return false;
  const customerStops = stops.slice(1, -1);
  const ids = customerStops.map((stop) => stop.customerId);
  return customerStops.every((stop) => stop.stopType === "customer") &&
    new Set(ids).size === ids.length &&
    ids.every((id) => typeof id === "string" && draft.selectedCustomerIds.includes(id));
}

export interface RouteOptimizationToken {
  generation: number;
  signature: string;
}

export function createRouteOptimizationGuard() {
  let generation = 0;
  let pending: RouteOptimizationToken | null = null;

  return {
    begin(signature: string): RouteOptimizationToken | null {
      if (pending) return null;
      pending = { generation, signature };
      return pending;
    },
    invalidate(): void {
      generation += 1;
    },
    isCurrent(token: RouteOptimizationToken, signature: string): boolean {
      return pending === token && token.generation === generation && token.signature === signature;
    },
    finish(token: RouteOptimizationToken): void {
      if (pending === token) pending = null;
    },
  };
}
