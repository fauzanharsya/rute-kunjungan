import type { GoogleMapsHandoffSegment, LocationPoint } from "@/types/domain";

/**
 * Maximum total points per Google Maps segment (origin + waypoints + destination).
 * Google Maps allows up to 10 waypoints in the Directions API, but the Figma
 * constraint specifies max 10 total points per route. We conservatively set
 * max 10 total points per segment, meaning up to 8 intermediate waypoints.
 */
const MAX_POINTS_PER_SEGMENT = 10;

/**
 * Builds a Google Maps Directions URL from an ordered list of points.
 *
 * Uses the path-based format:
 *   https://www.google.com/maps/dir/lat,lng/lat,lng/...
 *
 * Each coordinate pair is encoded as `latitude,longitude` and separated by `/`.
 * Coordinates are numeric values with optional negative sign and decimal point,
 * so no URI encoding is needed beyond standard path-safe characters.
 *
 * @param points - Ordered points from origin through waypoints to destination
 * @returns A Google Maps Directions URL string
 */
function buildDirectionsUrl(points: LocationPoint[]): string {
  const coords = points
    .map((p) => `${p.latitude},${p.longitude}`)
    .join("/");
  return `https://www.google.com/maps/dir/${coords}`;
}

/**
 * Builds Google Maps handoff segments from ordered stops.
 *
 * Converts the optimized stop order into one or more Google Maps Directions URLs.
 * When the total number of points exceeds the per-segment limit (10), the route
 * is conservatively split into sequential segments with overlapping boundaries
 * (the destination of segment N becomes the origin of segment N+1).
 *
 * Segment labels follow the format "Bagian X dari Y" with 1-based indexing.
 *
 * @param orderedPoints - Ordered list of LocationPoints (start, then customers in
 *                        optimized order, then end)
 * @returns Array of GoogleMapsHandoffSegment objects
 */
export function buildGoogleMapsSegments(
  orderedPoints: LocationPoint[],
): GoogleMapsHandoffSegment[] {
  const totalPoints = orderedPoints.length;

  if (totalPoints < 2) {
    return [];
  }

  const maxPoints = MAX_POINTS_PER_SEGMENT;

  // Calculate how many segments are needed.
  // Each segment carries at most maxPoints points. Subsequent segments overlap
  // by 1 point (the previous segment's destination becomes the next origin).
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

    // Each segment must have at least origin and destination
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
