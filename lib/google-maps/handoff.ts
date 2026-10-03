import type { GoogleMapsHandoffSegment, LocationPoint } from "@/types/domain";

export type Coordinate = Pick<LocationPoint, "latitude" | "longitude">;
export type NavigationTravelMode = "driving" | "two-wheeler";

const MAX_POINTS_PER_SEGMENT = 10;
const DIRECTIONS_URL = "https://www.google.com/maps/dir/";

function formatCoordinate(point: Coordinate): string {
  return `${point.latitude},${point.longitude}`;
}

function buildDirectionsUrl(points: LocationPoint[]): string {
  const params = new URLSearchParams({
    api: "1",
    origin: formatCoordinate(points[0]!),
    destination: formatCoordinate(points[points.length - 1]!),
  });
  const waypoints = points.slice(1, -1);
  if (waypoints.length > 0) {
    params.set("waypoints", waypoints.map(formatCoordinate).join("|"));
  }
  return `${DIRECTIONS_URL}?${params.toString()}`;
}

export function buildGoogleMapsNavigationUrl(
  destination: Coordinate,
  travelMode: NavigationTravelMode,
): string {
  const params = new URLSearchParams({
    api: "1",
    destination: formatCoordinate(destination),
    travelmode: travelMode,
    dir_action: "navigate",
  });
  return `${DIRECTIONS_URL}?${params.toString()}`;
}

export function buildGoogleMapsSegments(
  orderedPoints: LocationPoint[],
): GoogleMapsHandoffSegment[] {
  const totalPoints = orderedPoints.length;

  if (totalPoints < 2) {
    return [];
  }

  const maxPoints = MAX_POINTS_PER_SEGMENT;

  const remainingAfterFirst = Math.max(0, totalPoints - maxPoints);
  const step = maxPoints - 1;
  const segmentCount =
    remainingAfterFirst > 0
      ? 1 + Math.ceil(remainingAfterFirst / step)
      : 1;

  const segments: GoogleMapsHandoffSegment[] = [];

  for (let i = 0; i < segmentCount; i++) {
    const startIdx = i * step;
    const endIdx = Math.min(startIdx + maxPoints, totalPoints);

    const segmentPoints = orderedPoints.slice(startIdx, endIdx);

    if (segmentPoints.length < 2) {
      break;
    }

    const origin = segmentPoints[0]!;
    const destination = segmentPoints[segmentPoints.length - 1]!;
    const waypoints = segmentPoints.slice(1, -1);

    const url = buildDirectionsUrl(segmentPoints);

    segments.push({
      index: i + 1,
      label: `Bagian ${i + 1} dari ${segmentCount}`,
      origin,
      destination,
      waypoints,
      url,
    });

    if (endIdx >= totalPoints) {
      break;
    }
  }

  return segments;
}
