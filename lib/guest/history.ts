import type { OptimizedRouteResult, RouteStopSnapshot } from "@/types/domain";
import {
  GuestStorageError,
  readGuestEnvelope,
  writeGuestEnvelope,
} from "./store";
import { upsertGuestHistoryEntry } from "./types";

export function addGuestHistoryEntry(entry: OptimizedRouteResult): void {
  const result = readGuestEnvelope();
  const updated = {
    ...result.envelope,
    history: upsertGuestHistoryEntry(result.envelope.history, entry),
  };
  let history = updated.history;

  while (true) {
    try {
      writeGuestEnvelope({ ...updated, history });
      return;
    } catch (err) {
      if (
        !(err instanceof GuestStorageError) ||
        err.code !== "quota-exceeded" ||
        history.length <= 1
      ) {
        throw err;
      }
      history = history.slice(0, -1);
    }
  }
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
