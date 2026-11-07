import type { NavigationTravelMode } from "@/lib/google-maps/handoff";
import type { GoogleMapsHandoffSegment } from "@/types/domain";

export interface HandoffProgression {
  identity: string;
  selectedStopIndex: number;
  activeSegmentIndex: number;
  travelMode: NavigationTravelMode | null;
}

export function isNavigationTravelMode(value: unknown): value is NavigationTravelMode {
  return value === "driving" || value === "two-wheeler";
}

export function getHandoffIdentity(owner: string, routePlanId: string): string {
  return JSON.stringify([owner, routePlanId]);
}

export function resolveHandoffProgression(
  progression: HandoffProgression | null,
  identity: string,
  candidateCount: number,
  segmentCount: number,
): HandoffProgression {
  const current = progression?.identity === identity ? progression : null;
  return {
    identity,
    selectedStopIndex: Math.min(
      Math.max(current?.selectedStopIndex ?? 0, 0),
      Math.max(candidateCount - 1, 0),
    ),
    activeSegmentIndex: Math.min(
      Math.max(current?.activeSegmentIndex ?? 0, 0),
      Math.max(segmentCount - 1, 0),
    ),
    travelMode: isNavigationTravelMode(current?.travelMode) ? current.travelMode : null,
  };
}

export function getSegmentStopIndices(
  segments: GoogleMapsHandoffSegment[],
  totalStops: number,
  segmentIndex: number,
): number[] {
  if (segmentIndex < 0 || segmentIndex >= segments.length || totalStops < 2) return [];

  let start = 0;
  for (let index = 0; index < segments.length; index++) {
    const length = segments[index]!.waypoints.length + 2;
    if (length < 2 || length > 10 || start + length > totalStops) return [];
    if (index === segmentIndex) {
      return Array.from({ length }, (_, offset) => start + offset);
    }
    start += length - 1;
  }
  return [];
}

export function selectHandoffStop(
  progression: HandoffProgression,
  nextIndex: number,
  candidateOrderedIndices: number[],
  segments: GoogleMapsHandoffSegment[],
  totalStops: number,
): HandoffProgression {
  const selectedStopIndex = Math.min(
    Math.max(nextIndex, 0),
    Math.max(candidateOrderedIndices.length - 1, 0),
  );
  const orderedIndex = candidateOrderedIndices[selectedStopIndex];
  const containingSegments = segments.flatMap((_, index) =>
    orderedIndex !== undefined && getSegmentStopIndices(segments, totalStops, index).includes(orderedIndex)
      ? [index]
      : [],
  );
  return {
    ...progression,
    selectedStopIndex,
    activeSegmentIndex: containingSegments.includes(progression.activeSegmentIndex)
      ? progression.activeSegmentIndex
      : (containingSegments[0] ?? progression.activeSegmentIndex),
  };
}
