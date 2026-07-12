import assert from "node:assert";
import { describe, it } from "node:test";
import { buildGoogleMapsSegments } from "@/lib/google-maps/handoff";
import type { LocationPoint } from "@/types/domain";

/**
 * Helper to create a LocationPoint for testing.
 */
function makePoint(label: string, lat: number, lng: number): LocationPoint {
  return {
    label,
    address: label,
    latitude: lat,
    longitude: lng,
    source: "manual",
  };
}

/**
 * Helper to build a sequential array of points with predictable labels.
 */
function makePoints(count: number, baseLat = -6.2, baseLng = 106.8): LocationPoint[] {
  return Array.from({ length: count }, (_, i) =>
    makePoint(`Point ${i}`, baseLat - i * 0.01, baseLng + i * 0.01),
  );
}

describe("buildGoogleMapsSegments — single-link routes", () => {
  it("returns empty array for empty points", () => {
    const result = buildGoogleMapsSegments([]);
    assert.strictEqual(result.length, 0);
  });

  it("returns empty array for single point", () => {
    const points = [makePoint("Only", -6.2, 106.8)];
    const result = buildGoogleMapsSegments(points);
    assert.strictEqual(result.length, 0);
  });

  it("returns single segment for start-end only (2 points)", () => {
    const points = [makePoint("Start", -6.2, 106.8), makePoint("End", -6.3, 106.9)];
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0]!.index, 1);
    assert.strictEqual(result[0]!.label, "Bagian 1 dari 1");
    assert.strictEqual(result[0]!.waypoints.length, 0);
    assert.strictEqual(result[0]!.url, "https://www.google.com/maps/dir/-6.2,106.8/-6.3,106.9");
  });

  it("returns single segment for exactly 10 points", () => {
    const points = makePoints(10);
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 1);
    assert.strictEqual(result[0]!.index, 1);
    assert.strictEqual(result[0]!.label, "Bagian 1 dari 1");
    assert.strictEqual(result[0]!.origin.label, "Point 0");
    assert.strictEqual(result[0]!.destination.label, "Point 9");
    assert.strictEqual(result[0]!.waypoints.length, 8);
  });
});

describe("buildGoogleMapsSegments — split-link routes", () => {
  it("splits into 2 segments for 11 points", () => {
    const points = makePoints(11);
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 2);

    // Segment 1: points 0-9 (10 points)
    assert.strictEqual(result[0]!.index, 1);
    assert.strictEqual(result[0]!.label, "Bagian 1 dari 2");
    assert.strictEqual(result[0]!.origin.label, "Point 0");
    assert.strictEqual(result[0]!.destination.label, "Point 9");
    assert.strictEqual(result[0]!.waypoints.length, 8);

    // Segment 2: points 9-10 (2 points, overlap at index 9)
    assert.strictEqual(result[1]!.index, 2);
    assert.strictEqual(result[1]!.label, "Bagian 2 dari 2");
    assert.strictEqual(result[1]!.origin.label, "Point 9");
    assert.strictEqual(result[1]!.destination.label, "Point 10");
    assert.strictEqual(result[1]!.waypoints.length, 0);
  });

  it("splits into 2 segments for 19 points (max per segment)", () => {
    const points = makePoints(19);
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 2);

    // Segment 1: points 0-9
    assert.strictEqual(result[0]!.index, 1);
    assert.strictEqual(result[0]!.destination.label, "Point 9");

    // Segment 2: points 9-18 (10 points including overlap)
    assert.strictEqual(result[1]!.index, 2);
    assert.strictEqual(result[1]!.origin.label, "Point 9");
    assert.strictEqual(result[1]!.destination.label, "Point 18");
    assert.strictEqual(result[1]!.waypoints.length, 8);
  });

  it("splits into 3 segments for 22 points", () => {
    const points = makePoints(22);
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 3);

    // Segment 1: points 0-9
    assert.strictEqual(result[0]!.index, 1);
    assert.strictEqual(result[0]!.label, "Bagian 1 dari 3");
    assert.strictEqual(result[0]!.origin.label, "Point 0");
    assert.strictEqual(result[0]!.destination.label, "Point 9");

    // Segment 2: points 9-18
    assert.strictEqual(result[1]!.index, 2);
    assert.strictEqual(result[1]!.label, "Bagian 2 dari 3");
    assert.strictEqual(result[1]!.origin.label, "Point 9");
    assert.strictEqual(result[1]!.destination.label, "Point 18");

    // Segment 3: points 18-21
    assert.strictEqual(result[2]!.index, 3);
    assert.strictEqual(result[2]!.label, "Bagian 3 dari 3");
    assert.strictEqual(result[2]!.origin.label, "Point 18");
    assert.strictEqual(result[2]!.destination.label, "Point 21");
  });
});

describe("buildGoogleMapsSegments — ordered-stop preservation", () => {
  it("preserves stop order across two segments", () => {
    const points = makePoints(15);
    const result = buildGoogleMapsSegments(points);

    // Collect all labels in order from all segments
    const orderedLabels: string[] = [];
    for (const segment of result) {
      orderedLabels.push(segment.origin.label);
      for (const wp of segment.waypoints) {
        orderedLabels.push(wp.label);
      }
      orderedLabels.push(segment.destination.label);
    }

    // Remove duplicates at segment boundaries (overlapping points)
    const deduplicated = orderedLabels.filter(
      (label, idx, arr) => idx === 0 || label !== arr[idx - 1],
    );

    // Verify all original points are preserved in order
    assert.strictEqual(deduplicated.length, points.length);
    deduplicated.forEach((label, idx) => {
      assert.strictEqual(label, points[idx]!.label);
    });
  });

  it("preserves stop order across three segments", () => {
    const points = makePoints(25);
    const result = buildGoogleMapsSegments(points);

    const orderedLabels: string[] = [];
    for (const segment of result) {
      orderedLabels.push(segment.origin.label);
      for (const wp of segment.waypoints) {
        orderedLabels.push(wp.label);
      }
      orderedLabels.push(segment.destination.label);
    }

    const deduplicated = orderedLabels.filter(
      (label, idx, arr) => idx === 0 || label !== arr[idx - 1],
    );

    assert.strictEqual(deduplicated.length, points.length);
    deduplicated.forEach((label, idx) => {
      assert.strictEqual(label, points[idx]!.label);
    });
  });
});

describe("buildGoogleMapsSegments — encoded coordinates", () => {
  it("builds correct URL for start-waypoint-end route", () => {
    const points = [
      makePoint("Start", -6.2, 106.8),
      makePoint("Middle", -6.25, 106.85),
      makePoint("End", -6.3, 106.9),
    ];
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 1);
    assert.strictEqual(
      result[0]!.url,
      "https://www.google.com/maps/dir/-6.2,106.8/-6.25,106.85/-6.3,106.9",
    );
  });

  it("handles negative longitude values (west)", () => {
    const points = [
      makePoint("Start", 40.7128, -74.006),
      makePoint("End", 34.0522, -118.2437),
    ];
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 1);
    assert.strictEqual(
      result[0]!.url,
      "https://www.google.com/maps/dir/40.7128,-74.006/34.0522,-118.2437",
    );
  });

  it("handles coordinates at equator and prime meridian", () => {
    const points = [
      makePoint("Start", 0, 0),
      makePoint("End", 0.1, 0.1),
    ];
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 1);
    assert.strictEqual(
      result[0]!.url,
      "https://www.google.com/maps/dir/0,0/0.1,0.1",
    );
  });

  it("includes all waypoints in split segment URLs", () => {
    const points = makePoints(12);
    const result = buildGoogleMapsSegments(points);

    assert.strictEqual(result.length, 2);

    // Segment 1 URL: points 0-9
    const seg1Expected = Array.from({ length: 10 }, (_, i) => {
      const p = points[i]!;
      return `${p.latitude},${p.longitude}`;
    }).join("/");
    assert.strictEqual(
      result[0]!.url,
      `https://www.google.com/maps/dir/${seg1Expected}`,
    );

    // Segment 2 URL: points 9-11
    const seg2Expected = Array.from({ length: 3 }, (_, i) => {
      const p = points[9 + i]!;
      return `${p.latitude},${p.longitude}`;
    }).join("/");
    assert.strictEqual(
      result[1]!.url,
      `https://www.google.com/maps/dir/${seg2Expected}`,
    );
  });
});
