import {
  isNavigationTravelMode,
  type HandoffProgression,
} from "@/lib/google-maps/handoff-progress";

export const HANDOFF_SESSION_KEY = "rutekunjungan.maps-handoff.v1";

type SessionStorageLike = Pick<Storage, "getItem" | "setItem">;

function isIndex(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function parseProgression(identity: string, value: unknown): HandoffProgression | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { selectedStopIndex, activeSegmentIndex, travelMode } = value as Record<string, unknown>;
  if (!isIndex(selectedStopIndex) || !isIndex(activeSegmentIndex)) return null;
  return {
    identity,
    selectedStopIndex,
    activeSegmentIndex,
    travelMode: isNavigationTravelMode(travelMode) ? travelMode : null,
  };
}

function readAll(storage: SessionStorageLike): Record<string, unknown> {
  try {
    const raw = storage.getItem(HANDOFF_SESSION_KEY);
    if (!raw) return {};
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function readHandoffProgression(storage: SessionStorageLike, identity: string): HandoffProgression | null {
  return parseProgression(identity, readAll(storage)[identity]);
}

export function writeHandoffProgression(storage: SessionStorageLike, progression: HandoffProgression): boolean {
  const { identity, selectedStopIndex, activeSegmentIndex, travelMode } = progression;
  try {
    storage.setItem(
      HANDOFF_SESSION_KEY,
      JSON.stringify({
        ...readAll(storage),
        [identity]: { selectedStopIndex, activeSegmentIndex, travelMode },
      }),
    );
    return true;
  } catch {
    return false;
  }
}
