import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildGoogleMapsNavigationUrl,
  buildGoogleMapsSegments,
} from "@/lib/google-maps/handoff";
import type { LocationPoint } from "@/types/domain";

function makePoint(index: number): LocationPoint {
  return {
    label: `Point ${index}`,
    address: `Point ${index}`,
    latitude: index,
    longitude: -index,
    source: "manual",
  };
}

function makePoints(count: number): LocationPoint[] {
  return Array.from({ length: count }, (_, index) => makePoint(index));
}

function assertSegmentUrl(segment: ReturnType<typeof buildGoogleMapsSegments>[number]) {
  const url = new URL(segment.url);
  assert.equal(url.origin, "https://www.google.com");
  assert.equal(url.pathname, "/maps/dir/");
  assert.equal(url.searchParams.get("api"), "1");
  assert.equal(
    url.searchParams.get("origin"),
    `${segment.origin.latitude},${segment.origin.longitude}`,
  );
  assert.equal(
    url.searchParams.get("destination"),
    `${segment.destination.latitude},${segment.destination.longitude}`,
  );
  assert.equal(
    url.searchParams.get("waypoints"),
    segment.waypoints.length > 0
      ? segment.waypoints.map((point) => `${point.latitude},${point.longitude}`).join("|")
      : null,
  );
  assert.equal(url.searchParams.has("travelmode"), false);
  assert.equal(url.searchParams.has("dir_action"), false);
}

describe("buildGoogleMapsSegments", () => {
  it("returns no segments for fewer than two points", () => {
    assert.deepEqual(buildGoogleMapsSegments([]), []);
    assert.deepEqual(buildGoogleMapsSegments(makePoints(1)), []);
  });

  it("encodes origin and destination without an empty waypoints field", () => {
    const [segment] = buildGoogleMapsSegments([
      { ...makePoint(0), latitude: -6.2, longitude: 106.8 },
      { ...makePoint(1), latitude: -6.3, longitude: 106.9 },
    ]);
    assert.ok(segment);
    assert.equal(segment.label, "Bagian 1 dari 1");
    assert.deepEqual(segment.waypoints, []);
    assert.equal(
      segment.url,
      "https://www.google.com/maps/dir/?api=1&origin=-6.2%2C106.8&destination=-6.3%2C106.9",
    );
    assertSegmentUrl(segment);
  });

  it("encodes eight waypoints in the exact visit order at the ten-point limit", () => {
    const points = makePoints(10);
    const [segment] = buildGoogleMapsSegments(points);
    assert.ok(segment);
    assert.deepEqual(segment.waypoints, points.slice(1, 9));
    assert.equal(
      segment.url,
      "https://www.google.com/maps/dir/?api=1&origin=0%2C0&destination=9%2C-9&waypoints=1%2C-1%7C2%2C-2%7C3%2C-3%7C4%2C-4%7C5%2C-5%7C6%2C-6%7C7%2C-7%7C8%2C-8",
    );
    assertSegmentUrl(segment);
  });

  it("splits eleven points into two segments with an overlapping boundary", () => {
    const points = makePoints(11);
    const segments = buildGoogleMapsSegments(points);
    assert.equal(segments.length, 2);
    assert.deepEqual(segments.map((segment) => segment.label), [
      "Bagian 1 dari 2",
      "Bagian 2 dari 2",
    ]);
    assert.deepEqual(segments.map((segment) => segment.index), [1, 2]);
    assert.deepEqual(segments.map((segment) => segment.waypoints.length), [8, 0]);
    assert.equal(segments[0]?.destination, points[9]);
    assert.equal(segments[1]?.origin, points[9]);
    assert.equal(segments[1]?.destination, points[10]);
    for (const segment of segments) assertSegmentUrl(segment);
  });

  it("fits nineteen points exactly into two overlapping ten-point segments", () => {
    const points = makePoints(19);
    const segments = buildGoogleMapsSegments(points);
    assert.equal(segments.length, 2);
    assert.deepEqual(segments.map((segment) => segment.waypoints.length), [8, 8]);
    assert.equal(segments[0]?.origin, points[0]);
    assert.equal(segments[0]?.destination, points[9]);
    assert.equal(segments[1]?.origin, points[9]);
    assert.equal(segments[1]?.destination, points[18]);
    for (const segment of segments) assertSegmentUrl(segment);
  });

  it("retains every stop in order across three bounded links", () => {
    const points = makePoints(22);
    const segments = buildGoogleMapsSegments(points);
    assert.equal(segments.length, 3);
    assert.equal(segments[0]?.label, "Bagian 1 dari 3");
    assert.equal(segments[2]?.label, "Bagian 3 dari 3");
    assert.deepEqual(segments.map((segment) => segment.waypoints.length), [8, 8, 2]);
    const ordered = segments.flatMap((segment, index) => [
      ...(index === 0 ? [segment.origin] : []),
      ...segment.waypoints,
      segment.destination,
    ]);
    assert.deepEqual(ordered, points);
    for (const segment of segments) {
      assert.ok(segment.waypoints.length <= 8);
      assertSegmentUrl(segment);
    }
    for (let index = 1; index < segments.length; index++) {
      assert.equal(segments[index]?.origin, segments[index - 1]?.destination);
    }
  });

  it("encodes western longitudes and coordinates on the equator", () => {
    const points = [
      { ...makePoint(0), latitude: 0, longitude: 0 },
      { ...makePoint(1), latitude: 40.7128, longitude: -74.006 },
      { ...makePoint(2), latitude: 34.0522, longitude: -118.2437 },
    ];
    const [segment] = buildGoogleMapsSegments(points);
    assert.ok(segment);
    assert.equal(
      segment.url,
      "https://www.google.com/maps/dir/?api=1&origin=0%2C0&destination=34.0522%2C-118.2437&waypoints=40.7128%2C-74.006",
    );
    assertSegmentUrl(segment);
  });
});

describe("buildGoogleMapsNavigationUrl", () => {
  for (const travelMode of ["driving", "two-wheeler"] as const) {
    it(`requests ${travelMode} navigation with an encoded destination and no origin`, () => {
      const url = buildGoogleMapsNavigationUrl(
        { latitude: -6.25, longitude: 106.85 },
        travelMode,
      );
      assert.equal(
        url,
        `https://www.google.com/maps/dir/?api=1&destination=-6.25%2C106.85&travelmode=${travelMode}&dir_action=navigate`,
      );
      const parsed = new URL(url);
      assert.equal(parsed.origin, "https://www.google.com");
      assert.equal(parsed.pathname, "/maps/dir/");
      assert.equal(parsed.searchParams.get("api"), "1");
      assert.equal(parsed.searchParams.get("destination"), "-6.25,106.85");
      assert.equal(parsed.searchParams.get("dir_action"), "navigate");
      assert.equal(parsed.searchParams.has("origin"), false);
      assert.equal(parsed.searchParams.has("waypoints"), false);
      assert.equal(parsed.searchParams.get("travelmode"), travelMode);
      assert.ok(url.length < 2048);
    });
  }
});
