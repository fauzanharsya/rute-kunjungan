import type { OptimizedRouteResult, RouteStopSnapshot } from "@/types/domain";
import { readGuestEnvelope, writeGuestEnvelope } from "./store";
import { upsertGuestHistoryEntry } from "./types";

export function addGuestHistoryEntry(entry: OptimizedRouteResult): void {
  const result = readGuestEnvelope();
  const updated = {
    ...result.envelope,
    history: upsertGuestHistoryEntry(result.envelope.history, entry),
  };
  writeGuestEnvelope(updated);
}

export function listGuestHistory(): OptimizedRouteResult[] {
  const result = readGuestEnvelope();
  return [...result.envelope.history];
}

export function getGuestHistoryEntry(
  routePlanId: string,
): OptimizedRouteResult | undefined {
  const result = readGuestEnvelope();
  return result.envelope.history.find((h) => h.routePlanId === routePlanId);
}

export function deleteGuestHistoryEntry(routePlanId: string): void {
  const result = readGuestEnvelope();
  const updated = {
    ...result.envelope,
    history: result.envelope.history.filter(
      (h) => h.routePlanId !== routePlanId,
    ),
  };
  writeGuestEnvelope(updated);
}

export function renderStopsFromSnapshot(
  entry: OptimizedRouteResult,
): RouteStopSnapshot[] {
  return entry.orderedStops.map((stop) => ({
    ...stop,
  }));
}
